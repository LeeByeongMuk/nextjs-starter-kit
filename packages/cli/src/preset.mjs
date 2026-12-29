import { lstatSync, realpathSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

import { featureLabels, parseOptions, templates } from './options.mjs';
import { readConfig } from './readConfig.mjs';

const metadata = '.frontend-kit.json';
const maxBytes = 64 * 1024;
const multiple = ['platforms', 'delivery', 'eas'];
const identities = {
  displayName: '--display-name',
  scheme: '--scheme',
  bundleId: '--bundle-id',
  androidPackage: '--android-package',
};
const reusable = {
  style: '--style',
  ui: '--ui',
  bundler: '--bundler',
  ...Object.fromEntries(
    Object.keys(featureLabels).map(key => [key, `--${key}`])
  ),
  platforms: '--platforms',
  delivery: '--delivery',
  eas: '--eas',
};

/** 생성과 다시 읽기에서 같은 npm 프로젝트 이름 규칙을 사용한다. */
export function isProjectName(name) {
  return (
    typeof name === 'string' &&
    name.length <= 214 &&
    /^[a-z0-9][a-z0-9._-]*$/.test(name) &&
    name !== 'node_modules' &&
    name !== 'favicon.ico'
  );
}

function invalid() {
  throw new Error('프로젝트 설정 형식이나 옵션 조합을 확인하세요.');
}

function documentFor({ name, template, options }, includeIdentity) {
  if (includeIdentity && !isProjectName(name)) invalid();
  const record = { version: 1 };
  if (includeIdentity) record.name = name;
  record.template = template;
  record.options = {};
  const fields = Object.keys(reusable);
  if (includeIdentity) fields.push(...Object.keys(identities));
  for (const key of fields) {
    const value = options[key];
    if (value === undefined) continue;
    if (multiple.includes(key)) {
      if (!Array.isArray(value) || value.some(part => typeof part !== 'string'))
        invalid();
      record.options[key] = value.join(',');
    } else record.options[key] = value;
  }
  return record;
}

function optionFlags({ template, options }) {
  if (!templates.includes(template)) invalid();
  const flags = ['--template', template];
  for (const [key, flag] of Object.entries({ ...reusable, ...identities })) {
    if (!Object.hasOwn(options, key)) continue;
    const value = options[key];
    if (Object.hasOwn(featureLabels, key)) {
      if (typeof value !== 'boolean') invalid();
      if (value) flags.push(flag);
    } else {
      if (typeof value !== 'string') invalid();
      if (value === '' && multiple.includes(key)) continue;
      flags.push(flag, value);
    }
  }
  return flags;
}

function validate(record, includeIdentity) {
  const flags = optionFlags(record);
  const name = includeIdentity ? record.name : 'app';
  const project = { name, ...parseOptions(flags, name) };
  // 기본값까지 다시 직렬화해 누락되거나 허용 목록 밖에 있는 필드도 거부한다.
  if (!isDeepStrictEqual(record, documentFor(project, includeIdentity)))
    invalid();
  return project;
}

function bytes(project, includeIdentity) {
  const record = documentFor(project, includeIdentity);
  validate(record, includeIdentity);
  const result = Buffer.from(JSON.stringify(record, null, 2) + '\n');
  if (result.length > maxBytes)
    throw new Error('설정 파일의 크기는 64 KiB 이하여야 합니다.');
  return result;
}

/** 실행 플래그와 경로를 제외하고 생성에 사용한 설정을 기록한다. */
export function projectMetadata(project) {
  return bytes(project, true);
}

/** 새 프로젝트에서 다시 정할 이름과 모바일 식별자를 제거한다. */
export function presetBytes(project) {
  return bytes(project, false);
}

/** 프로젝트 설정을 create와 같은 옵션 검증기에 전달할 인자로 바꾼다. */
export function projectFlags(project) {
  const flags = optionFlags(documentFor(project, true));
  parseOptions(flags, project.name);
  return flags;
}

function load(input, project) {
  const label = project ? metadata : '프리셋 파일';
  try {
    if (typeof input !== 'string' || !input.trim()) invalid();
    const path = resolve(input);
    const directory = project ? path : dirname(path);
    if (!lstatSync(directory).isDirectory()) invalid();
    const target = realpathSync(directory);
    const { data: record } = readConfig(
      join(target, project ? metadata : basename(path)),
      maxBytes
    );
    return { target, ...validate(record, project) };
  } catch (error) {
    if (error.code === 'ENOENT')
      throw new Error(
        label +
          '을 찾을 수 없습니다.' +
          (project
            ? ' 이전 생성 앱은 adopt --help로 등록 방법을 확인하세요.'
            : '')
      );
    throw new Error(label + '의 경로와 버전, 설정 형식을 확인하세요.');
  }
}

/** 실제 프로젝트 폴더에서 .frontend-kit.json만 읽는다. */
export function readProject(input) {
  return load(input, true);
}

/** --preset을 검증한 생성 옵션으로 치환하고 새 프로젝트의 명시적 인자는 유지한다. */
export function expandPreset(flags) {
  const index = flags.indexOf('--preset');
  if (index < 0) return [...flags];
  const file = flags[index + 1];
  if (!file?.trim() || file.startsWith('--'))
    throw new Error('--preset 파일 경로가 필요합니다.');
  if (flags.lastIndexOf('--preset') !== index)
    throw new Error('--preset은 한 번만 지정하세요.');
  const preset = documentFor(load(file, false), false);
  const rest = flags.toSpliced(index, 2);
  const selected = [
    '--template',
    ...Object.keys(preset.options).map(key => reusable[key]),
  ];
  if (rest.some(flag => selected.includes(flag)))
    throw new Error('프리셋에 포함된 옵션을 중복 지정할 수 없습니다.');
  return [...optionFlags(preset), ...rest];
}
