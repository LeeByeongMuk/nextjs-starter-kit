import { join } from 'node:path';
import { isDeepStrictEqual, parseArgs } from 'node:util';

import { projectEntries } from './createProject.mjs';
import {
  availableDelivery,
  choice,
  easLabels,
  parseOptions,
} from './options.mjs';
import { projectFlags } from './preset.mjs';
import { readConfig } from './readConfig.mjs';
import { writeChanges } from './writeChanges.mjs';

export function readManifest(target) {
  try {
    const { bytes, data: manifest } = readConfig(
      join(target, 'package.json'),
      1024 * 1024
    );
    return { bytes, manifest };
  } catch {
    throw new Error('앱의 package.json 파일을 확인해 주세요.');
  }
}

function union(first, second) {
  return [...new Set([...first, ...second])];
}

export function additions(project, args) {
  const { values, positionals } = parseArgs({
    args,
    options: {
      'dry-run': { type: 'boolean' },
      eas: { type: 'string', multiple: true },
    },
    allowPositionals: true,
  });
  const { name, template, options } = project;
  const next = { ...options };
  if (positionals.length !== 1 || (values.eas?.length ?? 0) > 1)
    throw new Error(
      '추가할 기능을 쉼표로 구분하고 --eas는 한 번만 지정하세요.'
    );
  if (template === 'mobile') {
    const tools = choice(
      'delivery',
      positionals[0],
      availableDelivery(options.platforms),
      true
    );
    next.delivery = union(options.delivery, tools);
    if (values.eas) {
      if (!tools.includes('eas'))
        throw new Error('--eas를 쓰려면 추가할 기능에 eas를 포함하세요.');
      next.eas = union(
        options.eas,
        choice('eas', values.eas[0], easLabels, true)
      );
    }
  } else {
    if (positionals[0] !== 'a2ui' || values.eas)
      throw new Error('Next와 Admin에서는 a2ui를 추가할 수 있습니다.');
    next.a2ui = true;
  }
  const flags = projectFlags({ ...project, options: next });
  return {
    updated: { ...project, ...parseOptions(flags, name) },
    dryRun: !!values['dry-run'],
  };
}

function entries(snapshot, project) {
  return new Map(
    projectEntries(snapshot, project).map(({ segments, content }) => [
      segments.join('/'),
      content,
    ])
  );
}

// 사용자가 추가한 스크립트가 생성 명령과 겹치지 않을 때만 합친다.
function preserveScripts(before, after, current) {
  if (current.bytes.equals(before)) return { before, after };
  const original = JSON.parse(before);
  const next = JSON.parse(after);
  const { bytes, manifest } = current;
  const conflict = () =>
    new Error('package.json의 생성 설정과 사용자 변경이 충돌합니다.');
  if (
    !isDeepStrictEqual({ ...manifest, scripts: original.scripts }, original) ||
    !manifest.scripts ||
    typeof manifest.scripts !== 'object' ||
    Array.isArray(manifest.scripts) ||
    bytes.toString() !== JSON.stringify(manifest, null, 2) + '\n'
  )
    throw conflict();
  const scripts = { ...manifest.scripts };
  for (const [key, value] of Object.entries(next.scripts)) {
    if (original.scripts[key] === value) continue;
    if (
      Object.hasOwn(scripts, key) &&
      scripts[key] !== original.scripts[key] &&
      scripts[key] !== value
    )
      throw conflict();
    scripts[key] = value;
  }
  next.scripts = scripts;
  return {
    before: bytes,
    after: Buffer.from(JSON.stringify(next, null, 2) + '\n'),
  };
}

export function addFeatures(project, updated, snapshot, dryRun) {
  const current = readManifest(project.target);
  if (current.manifest?.name !== project.name)
    throw new Error('앱의 이름과 생성 기록이 일치하지 않습니다.');
  const original = entries(snapshot, project);
  const next = entries(snapshot, updated);
  const changes = [];
  for (const [path, after] of next) {
    const before = original.get(path) ?? null;
    if (before?.equals(after)) continue;
    const change =
      path === 'package.json'
        ? preserveScripts(before, after, current)
        : { before, after };
    changes.push({ path, ...change });
  }
  for (const path of original.keys()) {
    if (!next.has(path))
      throw new Error(`기존 파일을 삭제하는 변경은 지원하지 않습니다. ${path}`);
  }
  writeChanges(project.target, changes, { dryRun });
  if (!changes.length)
    return ['이미 선택한 기능입니다. 변경된 파일이 없습니다.'];
  const lines = [
    dryRun ? '다음 파일을 변경할 예정입니다.' : '다음 파일을 변경했습니다.',
    ...changes.map(
      ({ path, before }) => `${before ? '수정' : '추가'}  ${path}`
    ),
  ];
  if (changes.some(({ path }) => path === 'package-lock.json'))
    lines.push('적용 후 앱 폴더에서 npm ci를 실행하세요.');
  if (project.template === 'mobile')
    lines.push(
      '배포 준비는 앱의 README.md에서 확인하세요. 빌드나 전송은 실행하지 않았습니다.'
    );
  return lines;
}

export function adoptProject(project, snapshot, dryRun) {
  const original = entries(snapshot, project);
  const checks = ['package.json', 'package-lock.json', '.nvmrc'];
  if (project.template === 'mobile') checks.push('app.json');
  const changes = checks.map(path => ({
    path,
    before: original.get(path),
    after: original.get(path),
  }));
  const path = '.frontend-kit.json';
  changes.push({ path, before: null, after: original.get(path) });
  writeChanges(project.target, changes, { dryRun });
  return [
    dryRun
      ? '기존 설정이 일치합니다. .frontend-kit.json을 추가할 수 있습니다.'
      : '기존 설정을 확인하고 .frontend-kit.json을 추가했습니다.',
  ];
}
