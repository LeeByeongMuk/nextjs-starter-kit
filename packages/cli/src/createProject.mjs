import {
  closeSync,
  lstatSync,
  mkdirSync,
  openSync,
  realpathSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

/** 로컬 생성과 패키징에 사용하는 템플릿 목록. */
export const templates = ['next', 'admin'];
const usage = `사용법: frontend-kit create <경로> --template ${templates.join('|')}`;
const packageNamePattern = /^[a-z0-9][a-z0-9._-]*$/;
const reservedNames = new Set(['node_modules', 'favicon.ico']);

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
  const [command, input, flag, template] = args;
  if (
    args.length !== 4 ||
    command !== 'create' ||
    !input ||
    flag !== '--template'
  ) {
    throw new Error(usage);
  }
  if (!templates.includes(template))
    throw new Error(`지원하지 않는 템플릿입니다: ${template}`);

  const requested = resolve(input);
  const name = basename(requested);
  if (
    !packageNamePattern.test(name) ||
    name.length > 214 ||
    reservedNames.has(name)
  ) {
    throw new Error(
      '프로젝트 이름은 214자 이하의 영문 소문자, 숫자, 점, 밑줄, 하이픈으로 지정해 주세요.'
    );
  }

  ensureMissing(requested);
  const parent = realpathSync(dirname(requested));
  if (!lstatSync(parent).isDirectory())
    throw new Error('상위 경로가 디렉터리가 아닙니다.');
  return { name, target: join(parent, name), template };
}

const decode = value => Buffer.from(value, 'base64');
const encodeJson = value => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);

function projectEntries(snapshot, name) {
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
  return Object.entries(entries).map(([path, content]) => {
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
    return { segments, content };
  });
}

function rollback(created) {
  const failures = [];
  for (const { path, directory } of created.reverse()) {
    try {
      if (directory) rmdirSync(path);
      else unlinkSync(path);
    } catch (error) {
      if (error.code !== 'ENOENT') failures.push(path);
    }
  }
  return failures;
}

/** 요청 대상과 파일을 독점적으로 생성한다. 실패하면 이번 실행에서 만든 항목만 지운다. */
export function createProject({ target, name }, snapshot) {
  const entries = projectEntries(snapshot, name);
  const created = [];
  const directories = new Set();
  const createDirectory = path => {
    if (directories.has(path)) return;
    mkdirSync(path);
    directories.add(path);
    created.push({ path, directory: true });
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
      const fd = openSync(path, 'wx');
      created.push({ path, directory: false });
      try {
        writeFileSync(fd, content);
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

/** 로컬 원본과 패키징한 CLI에서 공유하는 명령 진입점. */
export async function runCreate(args, getSnapshot) {
  try {
    const project = parseCreateArgs(args);
    createProject(project, await getSnapshot(project.template));
    process.stdout.write(`프로젝트를 생성했습니다: ${project.target}\n`);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
