import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { applyDelivery } from './delivery.mjs';

const all = ['ios', 'android'];
const uuid = '01234567-0123-4567-89ab-0123456789ab';

function project(delivery, platforms = all, eas = [], template = 'mobile') {
  const manifest = { scripts: { build: 'expo export' } };
  const files = new Map([
    ['README.md', Buffer.from('# 모바일\n')],
    ['.gitignore', Buffer.from('.env\n\nbuild/\n')],
    [
      'app.json',
      Buffer.from(
        JSON.stringify({
          expo: {
            platforms,
            ios: { bundleIdentifier: 'test.app', buildNumber: '2' },
            android: { package: 'test.app', versionCode: 3 },
          },
        })
      ),
    ],
  ]);
  applyDelivery({
    template,
    options: { platforms, delivery, eas },
    manifest,
    files,
    asset: path =>
      readFileSync(
        join(import.meta.dirname, '../../template-assets/variants', path)
      ),
  });
  return { files, scripts: manifest.scripts };
}

test.each([
  ['mobile', undefined],
  ['mobile', ['fastlane']],
  ['next', ['eas']],
])(
  '%s에서 해당 경로를 선택하지 않으면 변경하지 않는다 (%j)',
  (template, delivery) => {
    const { files, scripts } = project(delivery, all, ['local'], template);
    expect(files.size).toBe(3);
    expect(scripts).toEqual({ build: 'expo export' });
    expect(files.get('README.md').toString()).toBe('# 모바일\n');
  }
);

test('네이티브 빌드와 EAS를 함께 선택해도 플랫폼과 모드를 지킨다', () => {
  for (const platforms of [all, ['ios'], ['android']]) {
    for (const modes of [['local'], ['cloud'], ['local', 'cloud']]) {
      const { files, scripts } = project(
        ['xcode', 'gradle', 'eas'],
        platforms,
        modes
      );
      const settings = JSON.parse(files.get('eas.json'));
      expect(settings.cli.appVersionSource).toBe('remote');
      expect(Object.keys(settings.build)).toEqual(modes);
      expect(Object.keys(settings.submit.production)).toEqual(platforms);
      expect(files.get('.gitignore').toString()).toMatch(/^\.env\n\nbuild\/\n/);
      expect(files.has('scripts/ExportOptions.plist')).toBe(
        platforms.includes('ios')
      );
      expect(files.has('scripts/release.gradle')).toBe(
        platforms.includes('android')
      );
      for (const name of Object.keys(scripts).slice(1)) {
        expect(files.get('README.md').toString()).toContain(`npm run ${name}`);
        expect(files.has(scripts[name].split(' ')[1])).toBe(true);
      }
      expect(scripts.build).toBe('expo export');
      for (const platform of all) {
        for (const mode of ['local', 'cloud'])
          expect(`eas:${platform}:${mode}` in scripts).toBe(
            platforms.includes(platform) && modes.includes(mode)
          );
      }
    }
  }
});

const fakeTools = `
import child from 'node:child_process';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join } from 'node:path';

Object.defineProperty(process, 'platform', { value: process.env.HOST_OS });
child.spawnSync = (tool, args, { cwd, env, shell }) => {
  if (shell !== false) throw new Error('Unexpected shell');
  const create = path => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, 'fixture');
  };
  appendFileSync(process.env.LOG, JSON.stringify([tool, ...args]) + '\\n');
  if (process.env.FAIL === tool) return { status: 17 };
  if (process.env.MISSING === tool) return { status: 0 };
  if (args.includes('prebuild') && args.includes('ios'))
    mkdirSync(join(cwd, 'ios/Mobile App.xcworkspace'), { recursive: true });
  if (args.includes('-exportPath'))
    create(join(args[args.indexOf('-exportPath') + 1], 'Mobile App.ipa'));
  if (args.includes('--output')) create(args[args.indexOf('--output') + 1]);
  if (args.includes(':app:bundleRelease')) {
    if (!env.ANDROID_KEY_PASSWORD) return { status: 2 };
    create(join(cwd, 'app/build/outputs/bundle/release/app-release.aab'));
  }
  if (tool === 'xcrun' && !env.API_PRIVATE_KEYS_DIR) return { status: 2 };
  return { status: 0 };
};
syncBuiltinESMExports();
`;

let temp;
beforeEach(() => {
  temp = mkdtempSync(join(realpathSync(tmpdir()), 'delivery test-'));
});
afterEach(() => rmSync(temp, { recursive: true, force: true }));

function install(options, platforms, modes) {
  const { files, scripts } = project(options, platforms, modes);
  const cwd = join(temp, 'mobile');
  const log = join(temp, 'calls');
  for (const [name, bytes] of files) {
    const path = join(cwd, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, bytes);
  }
  writeFileSync(join(temp, 'fake.mjs'), fakeTools);
  const invoke = (name, env = {}, args = []) => {
    writeFileSync(log, '');
    const [node, ...script] = scripts[name].split(' ');
    expect(node).toBe('node');
    const result = spawnSync(
      process.execPath,
      ['--import', '../fake.mjs', ...script, ...args],
      {
        cwd,
        env: { HOST_OS: 'darwin', LOG: log, ...env },
        encoding: 'utf8',
      }
    );
    const calls = readFileSync(log, 'utf8')
      .trim()
      .split('\n')
      .filter(Boolean)
      .map(line => JSON.parse(line));
    return { ...result, calls };
  };
  return { invoke, cwd, files };
}

test('iOS 워크스페이스와 아카이브를 준비하고 지정한 IPA만 별도로 업로드한다', () => {
  const { invoke, files } = install(['xcode'], ['ios']);
  expect(invoke('ios:xcode').calls[1]).toEqual([
    'open',
    '-a',
    'Xcode',
    expect.stringContaining('Mobile App.xcworkspace'),
  ]);
  expect(invoke('ios:build').calls).toEqual([]);
  const stopped = invoke('ios:prebuild', { FAIL: process.execPath });
  expect(stopped.status).toBe(17);
  expect(stopped.calls).toEqual([
    [process.execPath, 'scripts/check-native.mjs', 'ios'],
  ]);
  const built = invoke('ios:build', { APPLE_TEAM_ID: 'T123456789' });
  expect(built.status).toBe(0);
  expect(built.calls.map(([tool]) => tool)).toEqual([
    process.execPath,
    process.execPath,
    'xcodebuild',
    'xcodebuild',
  ]);
  expect(built.calls[1].slice(2)).toEqual([
    'prebuild',
    '--platform',
    'ios',
    '--no-clean',
  ]);
  expect(built.calls[2]).toEqual(
    expect.arrayContaining([
      '-scheme',
      'Mobile App',
      'DEVELOPMENT_TEAM=T123456789',
      'archive',
    ])
  );
  expect(built.calls[3]).toContain('-exportArchive');
  expect(files.get('scripts/ExportOptions.plist').toString()).toContain(
    '<string>export</string>'
  );
  const path = built.stdout.trim().slice(4);
  expect(invoke('ios:upload', {}, [path]).calls).toEqual([]);
  const key = join(temp, 'AuthKey_A123456789.p8');
  writeFileSync(key, 'fixture');
  const uploaded = invoke(
    'ios:upload',
    { ASC_KEY_ID: 'A123456789', ASC_ISSUER_ID: uuid, ASC_KEY_PATH: key },
    [path]
  );
  expect(uploaded.status).toBe(0);
  expect(uploaded.calls).toEqual([
    [
      'xcrun',
      'altool',
      '--upload-app',
      '-f',
      expect.stringContaining('Mobile App.ipa'),
      '--api-key',
      'A123456789',
      '--api-issuer',
      uuid,
    ],
  ]);
  expect(invoke('ios:prebuild', { HOST_OS: 'linux' }).status).toBe(1);
});

test.each(['linux', 'win32'])(
  'Android 릴리스는 키와 새 AAB를 요구하고 인수에 비밀번호를 싣지 않는다 (%s)',
  host => {
    const { invoke, files } = install(['gradle'], ['android']);
    const key = join(temp, 'upload.jks');
    writeFileSync(key, 'fixture');
    const env = {
      HOST_OS: host,
      ANDROID_KEYSTORE_PATH: key,
      ANDROID_KEY_ALIAS: 'upload',
      ANDROID_KEY_PASSWORD: 'mock-key',
      ANDROID_STORE_PASSWORD: 'mock-store',
    };
    expect(
      invoke('android:build', { ...env, ANDROID_STORE_PASSWORD: '' }).calls
    ).toEqual([]);
    expect(
      invoke('android:build', { ...env, ANDROID_KEY_ALIAS: 'androiddebugkey' })
        .calls
    ).toEqual([]);
    const tool = host === 'win32' ? 'cmd.exe' : './gradlew';
    const result = invoke('android:build', env);
    expect(result.status).toBe(0);
    expect(result.calls[0][0]).toBe(process.execPath);
    expect(result.calls[0][1]).toBe(
      join(temp, 'mobile/node_modules/expo/bin/cli')
    );
    if (host === 'win32') {
      expect(result.calls[1].slice(0, 5)).toEqual([
        'cmd.exe',
        '/d',
        '/s',
        '/c',
        'gradlew.bat',
      ]);
    }
    expect(result.calls[0].slice(2)).toEqual([
      'prebuild',
      '--platform',
      'android',
      '--no-clean',
    ]);
    expect(result.calls[1]).toEqual(
      expect.arrayContaining([
        tool,
        ':app:bundleRelease',
        '--init-script',
        '../scripts/release.gradle',
      ])
    );
    expect(JSON.stringify(result.calls)).not.toContain('mock-');
    expect(files.get('scripts/release.gradle').toString()).toContain(
      "getByName('release').signingConfig = upload"
    );
    expect(invoke('android:build', { ...env, MISSING: tool }).status).toBe(1);
    expect(invoke('android:build', { ...env, FAIL: tool }).status).toBe(17);
  }
);

test.each([
  ['ios', 'ipa'],
  ['android', 'aab'],
])(
  'EAS 로컬 단독 빌드와 명시한 파일 제출을 분리한다 (%s)',
  (platform, extension) => {
    const { invoke, cwd, files } = install(['eas'], [platform], ['local']);
    const name = `eas:${platform}:local`;
    const submit = `eas:submit:${platform}`;
    const result = invoke(name);
    expect(result.status).toBe(0);
    const path = result.stdout.trim().slice(4);
    expect(path.endsWith(`app.${extension}`)).toBe(true);
    expect(result.calls).toEqual([
      [
        'eas',
        'build',
        '--platform',
        platform,
        '--profile',
        'local',
        '--local',
        '--output',
        join(cwd, path),
      ],
    ]);
    expect(invoke(name, { MISSING: 'eas' }).status).toBe(1);
    expect(invoke(name, { HOST_OS: 'win32' }).calls).toEqual([]);
    expect(invoke(name, {}, ['--auto-submit']).calls).toEqual([]);
    expect(invoke(submit).calls).toEqual([]);
    expect(invoke(submit, {}, ['--id', uuid]).calls).toEqual([]);
    const uploaded = invoke(submit, {}, ['--path', path]);
    expect(uploaded.status).toBe(0);
    expect(uploaded.calls[0]).toEqual([
      'eas',
      'submit',
      '--platform',
      platform,
      '--profile',
      'production',
      '--path',
      path.replaceAll('\\', '/'),
      ...(platform === 'ios' ? ['--no-auto-testflight-setup'] : []),
    ]);
    for (const other of [join(cwd, path), `./${path}`])
      expect(invoke(submit, {}, ['--path', other]).calls).toEqual([]);
    if (platform === 'android')
      expect(
        JSON.parse(files.get('eas.json')).submit.production.android
      ).toEqual({ track: 'internal', releaseStatus: 'draft' });
    const outside = join(temp, `app.${extension}`);
    writeFileSync(outside, 'fixture');
    expect(invoke(submit, {}, ['--path', outside]).calls).toEqual([]);
    symlinkSync(outside, join(cwd, 'alias'));
    expect(invoke(submit, {}, ['--path', 'alias']).calls).toEqual([]);
  }
);

test('EAS 클라우드 빌드는 로컬 도구가 필요 없고 제출에는 명시한 빌드 ID를 쓴다', () => {
  const { invoke } = install(['eas'], ['ios'], ['cloud']);
  const built = invoke('eas:ios:cloud', { HOST_OS: 'win32' });
  expect(built.calls).toEqual([
    [
      'cmd.exe',
      '/d',
      '/s',
      '/c',
      'eas',
      'build',
      '--platform',
      'ios',
      '--profile',
      'cloud',
    ],
  ]);
  expect(invoke('eas:submit:ios', {}, ['--id', uuid]).calls[0]).toContain(uuid);
  expect(
    invoke('eas:submit:ios', { HOST_OS: 'win32' }, ['--id', uuid]).calls
  ).toEqual([
    [
      'cmd.exe',
      '/d',
      '/s',
      '/c',
      'eas',
      'submit',
      '--platform',
      'ios',
      '--profile',
      'production',
      '--id',
      uuid,
      '--no-auto-testflight-setup',
    ],
  ]);
  for (const args of [
    ['--id', `${uuid}&echo`],
    ['--latest'],
    ['--path', 'app.ipa'],
  ])
    expect(invoke('eas:submit:ios', {}, args).calls).toEqual([]);
});

test('Windows에서 로컬 EAS 산출물의 상대 경로만 배치 인수로 전달한다', () => {
  const { invoke, cwd } = install(['eas'], ['android'], ['local']);
  const submit = folder => {
    const dir = `build/eas-android-${folder}`;
    mkdirSync(join(cwd, dir), { recursive: true });
    const artifact = `${dir}/app.aab`;
    writeFileSync(join(cwd, artifact), 'fixture');
    return invoke('eas:submit:android', { HOST_OS: 'win32' }, [
      '--path',
      artifact,
    ]);
  };
  const valid = submit('Xf6aB2');
  expect(valid.status).toBe(0);
  expect(valid.calls).toEqual([
    [
      'cmd.exe',
      '/d',
      '/s',
      '/c',
      'eas',
      'submit',
      '--platform',
      'android',
      '--profile',
      'production',
      '--path',
      'build/eas-android-Xf6aB2/app.aab',
    ],
  ]);
  for (const name of [
    'space here',
    'nested/other',
    'one&two',
    '%TEMP%',
    'left(right)',
  ]) {
    const rejected = submit(name);
    expect(rejected.status).toBe(1);
    expect(rejected.calls).toEqual([]);
  }
});

test('Windows 배치 실행기는 등록된 도구와 단일 인수만 받는다', () => {
  const { invoke, cwd } = install(['eas'], ['ios'], ['cloud']);
  writeFileSync(
    join(cwd, 'scripts/eas.mjs'),
    [
      "import { runWrapper } from './delivery.mjs';",
      'const [tool, ...args] = process.argv.slice(4);',
      'runWrapper(tool, args);',
    ].join('\n')
  );
  const check = args => invoke('eas:ios:cloud', { HOST_OS: 'win32' }, args);
  expect(check(['gradle', '--no-daemon']).calls).toEqual([
    ['cmd.exe', '/d', '/s', '/c', 'gradlew.bat', '--no-daemon'],
  ]);
  for (const args of [
    ['unknown'],
    ['gradle', 'two words'],
    ['eas', '%TEMP%'],
    ['eas', ''],
  ]) {
    const refused = check(args);
    expect(refused.status).toBe(1);
    expect(refused.calls).toEqual([]);
    expect(refused.stderr).toMatch(/도구|인수/);
  }
});

test('외부 인증 파일은 실제 저장 위치를 확인하고 파일 자체의 링크와 프로젝트 내부 파일을 거부한다', () => {
  const { invoke, cwd } = install(['gradle'], ['android']);
  const dir = join(temp, 'private');
  const alias = join(temp, 'alias');
  mkdirSync(dir);
  symlinkSync(dir, alias, 'dir');
  const key = join(dir, 'upload.jks');
  writeFileSync(key, 'fixture');
  const link = join(temp, 'another.jks');
  symlinkSync(key, link);
  const local = join(cwd, 'upload.jks');
  writeFileSync(local, 'fixture');
  const run = path =>
    invoke('android:build', {
      ANDROID_KEYSTORE_PATH: path,
      ANDROID_KEY_ALIAS: 'upload',
      ANDROID_KEY_PASSWORD: 'mock-key',
      ANDROID_STORE_PASSWORD: 'mock-store',
    });
  const inside = join(cwd, 'link');
  symlinkSync(dir, inside, 'dir');
  expect(run(join(inside, 'upload.jks')).calls).toEqual([]);
  expect(run(link).calls).toEqual([]);
  expect(run(local).calls).toEqual([]);
  expect(run(join(alias, 'upload.jks')).status).toBe(0);
});
