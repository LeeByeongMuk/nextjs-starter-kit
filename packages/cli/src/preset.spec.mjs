import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { identifier, parseOptions } from './options.mjs';
import {
  expandPreset,
  isProjectName,
  presetBytes,
  projectFlags,
  projectMetadata,
  readProject,
} from './preset.mjs';

let directory;
let target;
let metadata;
let preset;
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'frontend-kit-preset-'));
  target = join(directory, 'old-app');
  mkdirSync(target);
  metadata = join(target, '.frontend-kit.json');
  preset = join(directory, 'preset.json');
});
afterEach(() => rmSync(directory, { recursive: true, force: true }));

function project(template, ...options) {
  const name = 'old-app';
  return {
    name,
    target,
    ...parseOptions(['--template', template, ...options], name),
  };
}

const mobile = [
  'mobile',
  '--style',
  'uniwind',
  '--ui',
  'paper',
  '--delivery',
  'eas,fastlane',
  '--eas',
  'cloud,local',
  '--display-name',
  '이전 앱',
  '--scheme',
  'oldapp',
  '--bundle-id',
  'dev.old.ios',
  '--android-package',
  'dev.old.android',
];

test.each([
  ['next'],
  ['next', '--style', 'scss', '--ui', 'none', '--bundler', 'webpack', '--a2ui'],
  ['next', '--board', '--assistant', '--openui', '--live'],
  ['admin', '--ui', 'shadcn'],
  ['admin', '--builder', '--mcp'],
  ['mobile'],
  ['mobile', '--board', '--notices'],
  ['mobile', '--platforms', 'android', '--delivery', 'gradle'],
  mobile,
])(
  '%s 설정과 명령 인자를 되살리되 실행 여부와 임의 속성을 저장하지 않는다',
  (...flags) => {
    const original = project(...flags);
    const request = project(...flags, '--install', '--dry-run');
    request.options.extra = 'discard-me';
    request.token = 'discard-me';
    const bytes = projectMetadata(request);
    expect(Buffer.isBuffer(bytes)).toBe(true);
    expect(bytes.toString()).toBe(
      JSON.stringify(JSON.parse(bytes), null, 2) + '\n'
    );
    expect(bytes.toString()).not.toMatch(/discard-me|install|dryRun|target/);
    expect(bytes).toEqual(projectMetadata(original));
    writeFileSync(metadata, bytes);
    const loaded = readProject(target);
    expect(loaded).toEqual({ ...original, target: realpathSync(target) });
    const args = projectFlags(request);
    expect(args.slice(0, 2)).toEqual(['--template', original.template]);
    expect(parseOptions(args, request.name)).toEqual({
      template: original.template,
      options: original.options,
    });
  }
);

test.each([
  ['next', '--board', '--assistant', '--openui', '--live'],
  ['admin', '--builder', '--mcp'],
  ['mobile', '--board'],
])(
  '%s 프리셋의 선택 기능을 복원하고 같은 기능의 재지정을 거부한다',
  (template, ...flags) => {
    const original = project(template, ...flags);
    writeFileSync(preset, presetBytes(original));
    const args = ['--preset', preset];
    expect(parseOptions(expandPreset(args), 'new-app').options).toEqual(
      original.options
    );
    for (const flag of flags) {
      expect(() => expandPreset([...args, flag])).toThrow('중복');
    }
  }
);

test('프리셋에는 재사용할 설정만 기록하며 새 앱의 이름과 실행 옵션을 받는다', () => {
  const bytes = presetBytes(project(...mobile, '--install'));
  expect(JSON.parse(bytes)).toEqual({
    version: 1,
    template: 'mobile',
    options: {
      style: 'uniwind',
      ui: 'paper',
      platforms: 'ios,android',
      delivery: 'fastlane,eas',
      eas: 'local,cloud',
    },
  });
  writeFileSync(preset, bytes);
  const defaults = parseOptions(
    expandPreset(['--preset', preset]),
    'new-app'
  ).options;
  expect(defaults.bundleId).toBe(identifier('new-app'));
  expect(defaults.androidPackage).toBe(identifier('new-app'));
  expect(defaults.displayName).toBeUndefined();
  expect(defaults.scheme).toBeUndefined();
  expect(defaults.install).toBe(false);
  const input = Object.freeze([
    '--install',
    '--preset',
    preset,
    '--dry-run',
    '--display-name',
    '새 앱',
    '--scheme',
    'newapp',
    '--bundle-id',
    'dev.new.ios',
    '--android-package',
    'dev.fresh.android',
  ]);
  expect(parseOptions(expandPreset(input), 'new-app').options).toEqual({
    ...defaults,
    install: true,
    dryRun: true,
    displayName: '새 앱',
    scheme: 'newapp',
    bundleId: 'dev.new.ios',
    androidPackage: 'dev.fresh.android',
  });
});

test('프리셋이 없을 때도 입력을 복사하고, 저장된 설정을 바꾸면 다시 검증한다', () => {
  const flags = ['--template', 'admin'];
  expect(expandPreset(flags)).toEqual(flags);
  expect(expandPreset(flags)).not.toBe(flags);
  const app = project('admin', '--ui', 'mui');
  app.options.a2ui = true;
  expect(projectFlags(app)).toContain('--a2ui');
  app.options.style = 'scss';
  expect(() => projectFlags(app)).toThrow('--style tailwind');
});

test('프리셋 경로가 없거나 기존 선택을 다시 지정하면 거부한다', () => {
  writeFileSync(preset, presetBytes(project('next')));
  for (const flags of [
    ['--preset'],
    ['--preset', '--install'],
    ['--preset', preset, '--preset', preset],
    ['--preset', preset, '--template', 'next'],
    ['--style', 'tailwind', '--preset', preset],
    ['--preset', preset, '--bundler', 'webpack'],
    ['--preset', preset, '--ui', 'none'],
    ['--preset', preset, '--a2ui'],
  ])
    expect(() => expandPreset(flags)).toThrow();
  writeFileSync(preset, presetBytes(project('mobile')));
  expect(() =>
    expandPreset(['--preset', preset, '--delivery', 'gradle'])
  ).toThrow();
});

test('형식 오류와 허용하지 않은 설정의 값을 오류 메시지에 노출하지 않는다', () => {
  const raw = JSON.parse(projectMetadata(project('next')));
  for (const value of [
    '{ "discard-me": ',
    'null',
    JSON.stringify({ ...raw, version: 2 }),
    JSON.stringify({ ...raw, name: '../discard-me' }),
    JSON.stringify({ ...raw, template: 'discard-me' }),
    JSON.stringify({ ...raw, options: [] }),
    JSON.stringify({ ...raw, options: { ...raw.options, a2ui: 'false' } }),
    JSON.stringify({ ...raw, options: { ...raw.options, board: true } }),
    JSON.stringify({ ...raw, options: { ...raw.options, builder: true } }),
    JSON.stringify({ ...raw, options: { ...raw.options, live: 'true' } }),
    JSON.stringify({ ...raw, options: { ...raw.options, assistant: false } }),
    JSON.stringify({
      ...raw,
      options: { ...raw.options, style: ['tailwind'] },
    }),
    JSON.stringify({ ...raw, options: { ...raw.options, bundler: undefined } }),
    JSON.stringify({
      ...raw,
      options: { ...raw.options, style: 'scss', ui: 'mui' },
    }),
    JSON.stringify({ ...raw, options: { ...raw.options, install: true } }),
    JSON.stringify({
      ...raw,
      options: { ...raw.options, ['__proto__']: 'discard-me' },
    }),
    JSON.stringify({ ...raw, target: 'discard-me' }),
    Buffer.from([0xff]),
    Buffer.alloc(128 * 1024),
  ]) {
    writeFileSync(metadata, value);
    expect(() => readProject(target)).toThrow(
      /^\.frontend-kit\.json(?!.*discard-me)/
    );
  }
});

test('프리셋에서 프로젝트 식별자나 실행 플래그를 주입할 수 없다', () => {
  const app = project(...mobile);
  const raw = JSON.parse(presetBytes(app));
  for (const options of [
    { install: true },
    { androidPackage: 'dev.old.android' },
    { platforms: ['ios'] },
    { scheme: 'oldapp' },
    { ui: '--install' },
    { token: 'discard-me' },
  ]) {
    writeFileSync(
      preset,
      JSON.stringify({ ...raw, options: { ...raw.options, ...options } })
    );
    expect(() => expandPreset(['--preset', preset])).toThrow(
      /^프리셋 파일(?!.*discard-me)/
    );
  }
  writeFileSync(preset, projectMetadata(app));
  expect(() => expandPreset(['--preset', preset])).toThrow();
});

test('선택한 프로젝트의 일반 파일만 읽고 디렉터리와 파일 링크는 거부한다', () => {
  expect(() => readProject(target)).toThrow('.frontend-kit.json');
  const saved = join(directory, 'saved.json');
  writeFileSync(saved, projectMetadata(project('admin')));
  expect(() => readProject(saved)).toThrow();
  symlinkSync(saved, metadata);
  expect(() => readProject(target)).toThrow();
  const folder = join(directory, 'other');
  mkdirSync(folder);
  writeFileSync(
    join(folder, '.frontend-kit.json'),
    projectMetadata(project('admin'))
  );
  const link = join(directory, 'alias');
  symlinkSync(folder, link, 'dir');
  expect(() => readProject(link)).toThrow();
  const wrong = join(directory, 'wrong');
  mkdirSync(join(wrong, '.frontend-kit.json'), { recursive: true });
  expect(() => readProject(wrong)).toThrow();
  writeFileSync(preset, presetBytes(project('admin')));
  const alias = join(directory, 'alias.json');
  symlinkSync(preset, alias);
  for (const file of [alias, directory, join(directory, 'absent.json')]) {
    expect(() => expandPreset(['--preset', file])).toThrow('프리셋');
  }
});

test('다시 읽을 수 없는 크기의 메타데이터는 생성 전에 거부한다', () => {
  const app = project('mobile', '--display-name', '가'.repeat(24 * 1024));
  expect(() => projectMetadata(app)).toThrow('64 KiB');
  expect(presetBytes(app)).toEqual(presetBytes(project('mobile')));
});

test('경로로 해석되는 이름, 예약어, 214자를 넘는 프로젝트 이름을 거부한다', () => {
  for (const name of [
    '../app',
    'node_modules',
    'favicon.ico',
    'Upper',
    '-app',
    '.app',
    1,
    'a'.repeat(215),
  ]) {
    expect(isProjectName(name)).toBe(false);
  }
  expect(isProjectName('my.app-1')).toBe(true);
  expect(isProjectName('a'.repeat(214))).toBe(true);
});
