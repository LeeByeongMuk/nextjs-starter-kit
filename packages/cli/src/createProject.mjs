import {
  closeSync,
  fstatSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  realpathSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

import { diagnostics, installPackages } from './environment.mjs';
import { help, parseOptions, summary, usage } from './options.mjs';
import { expandPreset, isProjectName, projectMetadata } from './preset.mjs';
import { applyProfile } from './profile.mjs';
import { Cancelled, terminal } from './terminal.mjs';
import { wizard } from './wizard.mjs';

export { templates } from './options.mjs';
const checkedParents = new WeakMap();

function ensureMissing(path) {
  try {
    lstatSync(path);
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }
  throw new Error(`이미 사용 중인 경로입니다: ${path}`);
}

/** 생성할 프로젝트 이름과 경로를 확인한다. 기존 경로와 깨진 symlink도 거부한다. */
export function parseCreateArgs(args) {
  const [command, input, ...flags] = args;
  if (command !== 'create' || !input || input.startsWith('--'))
    throw new Error(usage);
  const requested = resolve(input);
  const name = basename(requested);
  const { template, options } = parseOptions(expandPreset(flags), name);
  if (!isProjectName(name)) {
    throw new Error(
      '프로젝트 이름은 214자 이하의 영문 소문자, 숫자, 점, 밑줄, 하이픈으로 지정해 주세요.'
    );
  }

  ensureMissing(requested);
  const parent = realpathSync(dirname(requested));
  const stat = lstatSync(parent, { bigint: true });
  if (!stat.isDirectory()) throw new Error('상위 경로가 디렉터리가 아닙니다.');
  const project = { name, target: join(parent, name), template, options };
  checkedParents.set(project, { path: parent, stat });
  return project;
}

const decode = value => Buffer.from(value, 'base64');
const encodeJson = value => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);

/** 템플릿을 읽거나 쓸 때 루트 밖으로 벗어날 수 있는 경로를 거부한다. */
export function templateSegments(path) {
  const segments = path.split('/');
  if (
    segments.some(
      segment =>
        !segment ||
        segment === '.' ||
        segment === '..' ||
        /[\\:\0]/.test(segment)
    )
  ) {
    throw new Error(`템플릿에 잘못된 파일 경로가 있습니다: ${path}`);
  }
  return segments;
}

function expoConfig(bytes, name) {
  const values = { name, slug: name.replaceAll('.', '-') };
  const remaining = new Set(Object.keys(values));
  let depth = 0;
  let inExpo = false;
  let key;

  // 배열 서식과 플러그인 옵션을 보존하려고 expo 바로 아래의 문자열 값만 바꾼다.
  const tokens = /("(?:[^"\\]|\\.)*")(\s*:)?|[{}[\]]/g;
  const source = bytes
    .toString('utf8')
    .replace(tokens, (token, text, colon) => {
      if (!text) {
        depth += token === '{' || token === '[' ? 1 : -1;
      } else if (colon) {
        if (depth === 1) inExpo = JSON.parse(text) === 'expo';
        if (inExpo && depth === 2) key = JSON.parse(text);
      } else if (inExpo && depth === 2 && remaining.delete(key)) {
        return JSON.stringify(values[key]);
      }
      return token;
    });
  const { expo } = JSON.parse(source);
  if (remaining.size || expo?.name !== name || expo.slug !== values.slug)
    throw new Error('템플릿의 Expo 프로젝트 설정을 확인해 주세요.');
  return Buffer.from(source);
}

export function projectEntries(snapshot, project) {
  const { name } = project;
  if (snapshot.format !== 1 || !snapshot.files)
    throw new Error('템플릿 형식이 올바르지 않습니다.');
  const entries = Object.fromEntries(
    Object.entries(snapshot.files).map(([path, value]) => [path, decode(value)])
  );
  const manifest = JSON.parse(entries['package.json']);
  const lock = JSON.parse(entries['package-lock.json']);
  manifest.name = name;
  lock.name = name;
  lock.packages[''].name = name;
  entries['package.json'] = encodeJson(manifest);
  entries['package-lock.json'] = encodeJson(lock);
  if (entries['app.json'])
    entries['app.json'] = expoConfig(entries['app.json'], name);
  const files = new Map(Object.entries(entries));
  if (project.options) {
    applyProfile(project, files, manifest, snapshot);
    files.set('.frontend-kit.json', projectMetadata(project));
  }
  return [...files].map(([path, content]) => ({
    segments: templateSegments(path),
    content,
  }));
}

function unchanged({ parent, path, stat, content }) {
  if (parent && !unchanged(parent)) return false;
  const current = lstatSync(path, { bigint: true });
  if (
    stat.ino <= 0n ||
    current.dev !== stat.dev ||
    current.ino !== stat.ino ||
    current.birthtimeNs !== stat.birthtimeNs
  )
    return false;
  if (stat.isDirectory()) return current.isDirectory();
  return (
    current.isFile() &&
    current.nlink === 1n &&
    current.ctimeNs === stat.ctimeNs &&
    current.size === BigInt(content.length) &&
    readFileSync(path).equals(content)
  );
}

function rollback(created) {
  const failures = [];
  for (const entry of created.reverse()) {
    const { path, stat } = entry;
    try {
      if (!unchanged(entry)) failures.push(path);
      else if (stat.isDirectory()) rmdirSync(path);
      else unlinkSync(path);
    } catch (error) {
      if (error.code !== 'ENOENT') failures.push(path);
    }
  }
  return failures;
}

/** 요청 대상과 파일을 독점적으로 생성한다. 실패하면 이번 실행에서 만든 항목만 지운다. */
export function createProject(project, snapshot) {
  const { target } = project;
  const entries = projectEntries(snapshot, project);
  const created = [];
  const directories = new Map();
  const base = checkedParents.get(project);
  if (base) directories.set(base.path, base);
  function checkParent(path) {
    const entry = directories.get(path);
    if (
      (base || entry) &&
      (!entry || !unchanged(entry) || !entry.stat.isDirectory())
    )
      throw new Error(`생성 중 상위 폴더가 변경되었습니다: ${path}`);
  }
  const createDirectory = path => {
    if (directories.has(path)) return;
    checkParent(dirname(path));
    mkdirSync(path);
    const directory = {
      path,
      parent: directories.get(dirname(path)),
      stat: lstatSync(path, { bigint: true }),
    };
    directories.set(path, directory);
    created.push(directory);
  };

  try {
    createDirectory(target);
    for (const { segments, content } of entries) {
      let parent = target;
      for (const segment of segments.slice(0, -1)) {
        parent = join(parent, segment);
        createDirectory(parent);
      }
      const path = join(parent, segments.at(-1));
      checkParent(parent);
      const fd = openSync(path, 'wx');
      try {
        const file = {
          path,
          parent: directories.get(parent),
          stat: fstatSync(fd, { bigint: true }),
          content: Buffer.alloc(0),
        };
        created.push(file);
        writeFileSync(fd, content);
        file.stat = fstatSync(fd, { bigint: true });
        file.content = content;
      } finally {
        closeSync(fd);
      }
    }
  } catch (error) {
    const remaining = rollback(created);
    const detail = remaining.length
      ? ` 정리하지 못한 경로: ${remaining.join(', ')}`
      : '';
    throw new Error(`프로젝트 생성에 실패했습니다. ${error.message}${detail}`, {
      cause: error,
    });
  }
}

async function resolveInput(args) {
  const interactive = args.length === 1 && args[0] === 'create';
  if (
    interactive &&
    (!process.stdin.isTTY ||
      !process.stdout.isTTY ||
      /^(?:true|1)$/i.test(process.env.CI ?? ''))
  )
    throw new Error(usage);
  const project = interactive
    ? await wizard(
        terminal(),
        parseCreateArgs,
        diagnostics,
        process.env.npm_config_offline === 'true'
      )
    : parseCreateArgs(args);
  return { project, interactive };
}

/** 로컬 원본과 패키징한 CLI에서 공유하는 명령 진입점. */
export async function runCreate(
  args,
  getSnapshot,
  launcher = 'frontend-kit create'
) {
  try {
    if (
      (args.length === 1 && args[0] === '--help') ||
      (args.length === 2 && args[0] === 'create' && args[1] === '--help')
    ) {
      process.stdout.write(help(launcher) + '\n');
      return;
    }
    if (args[0] === 'create' && args.includes('--json')) {
      const { runProjectTool } = await import('./projectTools.mjs');
      const { lines, ok } = await runProjectTool(args, getSnapshot);
      process.stdout.write(lines.join('\n') + '\n');
      if (!ok) process.exitCode = 1;
      return;
    }
    const { project, interactive } = await resolveInput(args);
    if (project.options.dryRun) {
      process.stdout.write(
        summary(project) + '\n' + diagnostics(project).join('\n') + '\n'
      );
      return;
    }
    if (!interactive && project.options.delivery?.length)
      process.stdout.write(diagnostics(project).join('\n') + '\n');
    createProject(project, await getSnapshot(project.template));
    process.stdout.write(`프로젝트를 생성했습니다: ${project.target}\n`);
    if (project.options.install) installPackages(project.target);
    process.stdout.write(
      `새 폴더에서 ${project.options.install ? '' : 'npm ci 후 '}npm run dev를 실행하세요. 자세한 설정은 README.md를 확인하세요.\n`
    );
  } catch (error) {
    const hint = usage.replace('frontend-kit create', launcher);
    process.stderr.write(`${error.message.replace(usage, hint)}\n`);
    process.exitCode = error instanceof Cancelled ? 130 : 1;
  }
}
