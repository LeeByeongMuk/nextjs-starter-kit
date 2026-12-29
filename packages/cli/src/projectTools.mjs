import { lstatSync, realpathSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

import { addFeatures, additions, adoptProject, readManifest } from './add.mjs';
import { parseCreateArgs, projectEntries } from './createProject.mjs';
import { doctor } from './doctor.mjs';
import { help, parseOptions } from './options.mjs';
import {
  expandPreset,
  isProjectName,
  presetBytes,
  readProject,
} from './preset.mjs';
import { writeChanges } from './writeChanges.mjs';

function directory(input) {
  const path = resolve(input);
  if (!lstatSync(path, { throwIfNoEntry: false })?.isDirectory())
    throw new Error(
      '기존 폴더를 지정하세요. 심볼릭 링크는 사용할 수 없습니다.'
    );
  return realpathSync(path);
}

function savePreset(input, output) {
  const project = readProject(input);
  const path = basename(output);
  if (readManifest(project.target).manifest?.name !== project.name)
    throw new Error('앱의 이름과 생성 기록이 일치하지 않습니다.');
  if (
    !path.endsWith('.json') ||
    path === '.frontend-kit.json' ||
    path === '.json'
  )
    throw new Error('새 프리셋 파일의 이름을 .json으로 끝내세요.');
  const parent = directory(dirname(output));
  writeChanges(parent, [{ path, before: null, after: presetBytes(project) }]);
  return [`프리셋을 저장했습니다. ${join(parent, path)}`];
}

function legacyProject(input, args) {
  const target = directory(input);
  const name = readManifest(target).manifest?.name;
  if (!isProjectName(name))
    throw new Error('앱의 package.json에서 프로젝트 이름을 확인하세요.');
  const profile = parseOptions(expandPreset(args), name);
  if (args.includes('--install') || args.includes('--no-install'))
    throw new Error('adopt는 설치 옵션을 지원하지 않습니다.');
  return { target, name, ...profile };
}

function diagnosticReport(input, args) {
  const report = (template, ok, checks) => ({
    ok,
    lines: [JSON.stringify({ version: 1, template, ok, checks })],
  });
  const failure = (id, label) =>
    report(null, false, [{ id, label, status: 'fail' }]);
  if (
    !input?.trim() ||
    input.startsWith('--') ||
    args.length !== 1 ||
    args[0] !== '--json'
  )
    return failure('doctor.usage', 'frontend-kit doctor <경로> --json');

  let project;
  try {
    project = readProject(input);
  } catch {
    return failure(
      'project.metadata',
      '.frontend-kit.json의 경로와 버전, 설정 형식을 확인하세요. 이전 생성 앱은 adopt --help를 확인하세요.'
    );
  }
  const { ok, checks } = doctor(project);
  return report(project.template, ok, checks);
}

async function planReport(command, input, args, getSnapshot) {
  const failure = issue => ({
    ok: false,
    lines: [JSON.stringify({ version: 1, command, ok: false, issue })],
  });
  const flags = args.filter(arg => arg !== '--json');
  if (
    !input?.trim() ||
    input.startsWith('--') ||
    flags.length !== args.length - 1 ||
    flags.filter(arg => arg === '--dry-run').length !== 1 ||
    flags.includes('--install')
  )
    return failure('plan.usage');

  let issue = 'plan.input';
  try {
    const project =
      command === 'create'
        ? parseCreateArgs([command, input, ...flags])
        : command === 'adopt'
          ? legacyProject(input, flags)
          : readProject(input);
    const addition = command === 'add' ? additions(project, flags) : null;
    if (!(addition ?? project.options).dryRun) return failure('plan.usage');

    issue = 'plan.template';
    const snapshot = await getSnapshot(project.template);
    let files;
    if (command === 'create') {
      files = projectEntries(snapshot, project).map(({ segments }) => ({
        path: segments.join('/'),
        action: 'create',
      }));
    } else {
      issue = 'plan.conflict';
      const result = addition
        ? addFeatures(project, addition.updated, snapshot, true)
        : adoptProject(project, snapshot, true);
      files = result.files;
    }
    const report = {
      version: 1,
      command,
      ok: true,
      template: project.template,
      files,
      requiresInstall: files.some(file => file.path === 'package-lock.json'),
    };
    return { ok: true, lines: [JSON.stringify(report)] };
  } catch {
    return failure(issue);
  }
}

export async function runProjectTool([command, input, ...args], getSnapshot) {
  if (command === 'doctor' && (input === '--json' || args.includes('--json')))
    return diagnosticReport(input, args);
  if (
    ['create', 'adopt', 'add'].includes(command) &&
    (input === '--json' || args.includes('--json'))
  )
    return planReport(command, input, args, getSnapshot);
  if (input === '--help' && !args.length) return { ok: true, lines: [help()] };
  if (!input || input.startsWith('--')) throw new Error(help());
  if (command === 'doctor' && !args.length) return doctor(readProject(input));
  if (
    command === 'preset' &&
    input === 'save' &&
    args.length === 2 &&
    args.every(arg => arg && !arg.startsWith('--'))
  ) {
    return { ok: true, lines: savePreset(...args) };
  }
  if (command === 'adopt') {
    const project = legacyProject(input, args);
    const snapshot = await getSnapshot(project.template);
    return {
      ok: true,
      lines: adoptProject(project, snapshot, project.options.dryRun).lines,
    };
  }
  if (command === 'add') {
    const project = readProject(input);
    const { updated, dryRun } = additions(project, args);
    const snapshot = await getSnapshot(project.template);
    return {
      ok: true,
      lines: addFeatures(project, updated, snapshot, dryRun).lines,
    };
  }
  throw new Error(help());
}
