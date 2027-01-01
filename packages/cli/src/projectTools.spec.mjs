import { spawnSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';

import { assembleTemplate } from '../scripts/assembleTemplate.mjs';
import { additions } from './add.mjs';
import {
  createProject,
  parseCreateArgs,
  projectEntries,
} from './createProject.mjs';
import { parseOptions } from './options.mjs';
import { readProject } from './preset.mjs';
import { runProjectTool } from './projectTools.mjs';

let directory, target;
const snapshots = new Map();
const get = template => snapshots.get(template);
const run = (...args) => runProjectTool(args, get);
const file = path => join(target, path);
const read = path => readFileSync(file(path));
const json = path => JSON.parse(read(path));
const write = (path, value) =>
  writeFileSync(file(path), JSON.stringify(value, null, 2) + '\n');
const record = '.frontend-kit.json';

beforeAll(() => {
  for (const template of ['next', 'admin', 'mobile'])
    snapshots.set(template, assembleTemplate(template));
}, 90000);
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'kit-update-'));
  target = join(directory, 'demo-app');
});
afterEach(() => rmSync(directory, { recursive: true, force: true }));

function create(template, ...flags) {
  const project = parseCreateArgs([
    'create',
    target,
    '--template',
    template,
    ...flags,
  ]);
  createProject(project, get(template));
  return project;
}

function files() {
  return new Map(
    readdirSync(target, { recursive: true })
      .filter(path => lstatSync(file(path)).isFile())
      .map(path => [path.replaceAll('\\', '/'), read(path)])
  );
}

function expectUnchanged(previous) {
  const actual = files();
  expect([...actual.keys()].sort()).toEqual([...previous.keys()].sort());
  expect(
    [...previous]
      .filter(([path, data]) => !data.equals(actual.get(path)))
      .map(([path]) => path)
  ).toEqual([]);
}

function expectCreated(template, ...flags) {
  const project = {
    name: 'demo-app',
    ...parseOptions(['--template', template, ...flags], 'demo-app'),
  };
  const expected = new Map(
    projectEntries(get(template), project).map(({ segments, content }) => [
      segments.join('/'),
      content,
    ])
  );
  expectUnchanged(expected);
}

test.each([
  ['next', 'tailwind', 'kit'],
  ['admin', 'css-modules', 'none'],
])(
  '%s의 미리보기는 파일을 쓰지 않고 A2UI 추가 결과는 처음부터 선택한 앱과 동일하다',
  async (template, style, ui) => {
    const flags = ['--style', style, '--ui', ui];
    create(template, ...flags);
    const before = files();
    const planned = await run('add', target, 'a2ui', '--dry-run');
    expect(planned.lines.join('\n')).toMatch(
      /예정[\s\S]+package-lock\.json[\s\S]+npm ci/
    );
    expectUnchanged(before);
    await run('add', target, 'a2ui');
    expectCreated(template, ...flags, '--a2ui');
    expect((await run('add', target, 'a2ui')).lines.join('')).toContain(
      '변경된 파일이 없습니다'
    );
  },
  90000
);

test.each([
  ['next', ['--style', 'scss', '--ui', 'none'], 'a2ui', ['--a2ui']],
  [
    'mobile',
    ['--style', 'uniwind', '--ui', 'paper'],
    'fastlane',
    ['--delivery', 'fastlane'],
  ],
])(
  '%s에서 공지를 선택한 경우에만 경로와 계약을 추가하고 프리셋으로 복원한다',
  async (template, flags, feature, extra) => {
    create(template, ...flags);
    const core = 'vendor/core/package.json';
    const contract = 'vendor/core/src/notices.ts';
    expect(json(core).exports['./notices']).toBeUndefined();
    expect(existsSync(file(contract))).toBe(false);
    expect(existsSync(file('src/app/notices'))).toBe(false);
    const before = files();
    const features = `notices,${feature}`;
    const preview = await run('add', target, features, '--dry-run');
    expect(preview.lines.join('\n')).toContain(contract);
    expectUnchanged(before);
    await run('add', target, features);
    expectCreated(template, ...flags, ...extra, '--notices');
    expect(json(core).exports['./notices']).toBe('./src/notices.ts');
    expect(existsSync(file(contract))).toBe(true);
    expect(read('README.md').toString()).toContain(
      template === 'next' ? 'APP_API_URL' : 'EXPO_PUBLIC_NOTICE_API_URL'
    );
    const preset = join(directory, 'notices.json');
    await run('preset', 'save', target, preset);
    const replay = parseCreateArgs([
      'create',
      join(directory, 'copy'),
      '--preset',
      preset,
    ]);
    expect(replay.options.notices).toBe(true);
    expect((await run('add', target, 'notices')).lines.join('')).toContain(
      '변경된 파일이 없습니다'
    );
  },
  90000
);

test.each([
  ['next', 'vendor/core/src/notices.ts'],
  ['mobile', 'src/app/notices/[id].tsx'],
])(
  '%s에서 공지에 필요한 원본이 누락되면 파일을 쓰기 전에 거부한다',
  (template, missing) => {
    const project = parseCreateArgs([
      'create',
      target,
      '--template',
      template,
      '--notices',
    ]);
    const snapshot = structuredClone(get(template));
    delete snapshot.files[missing];
    expect(() => createProject(project, snapshot)).toThrow(missing);
    expect(existsSync(target)).toBe(false);
  }
);

test('공용 API 파일이 없는 Next 앱에는 다른 기능과 함께 공지를 추가하지 않는다', async () => {
  create('next');
  const api = 'src/shared/lib/api.ts';
  const content = read(api);
  unlinkSync(file(api));
  const before = files();
  for (const flags of [[], ['--dry-run']])
    await expect(run('add', target, 'notices,a2ui', ...flags)).rejects.toThrow(
      api
    );
  expectUnchanged(before);
  writeFileSync(file(api), content);
  await run('add', target, 'notices');
  unlinkSync(file(api));
  const withNotices = files();
  for (const flags of [[], ['--dry-run']])
    await expect(run('add', target, 'board', ...flags)).rejects.toThrow(api);
  expectUnchanged(withNotices);
  const report = await run('doctor', target);
  expect(report.ok).toBe(false);
  expect(report.lines.join('\n')).toContain(api);
});

test('사용자가 수정한 홈 화면을 유지하고 공지 추가 전체를 중단한다', async () => {
  create('next');
  writeFileSync(file('src/app/page.tsx'), '내 홈페이지');
  const before = files();
  await expect(run('add', target, 'notices')).rejects.toThrow('page.tsx');
  expectUnchanged(before);
});

test('도구를 한 번에 또는 순차로 추가하고 EAS 모드를 합친 결과가 같다', async () => {
  const flags = [
    '--display-name',
    '현장 앱',
    '--scheme',
    'kit',
    '--bundle-id',
    'com.example.work',
  ];
  create('mobile', ...flags);
  await run('add', target, 'eas', '--eas', 'local');
  await run('add', target, 'xcode,fastlane,eas', '--eas', 'cloud');
  await run('add', target, 'gradle,fastlane');
  expectCreated(
    'mobile',
    ...flags,
    '--delivery',
    'xcode,gradle,fastlane,eas',
    '--eas',
    'local,cloud'
  );
  const current = readProject(target);
  expect(current.options.bundleId).toBe('com.example.work');
  expect(current.options.androidPackage).toBe('com.example.appdemoapp');
  expect((await run('add', target, 'eas')).lines[0]).toContain('이미');
}, 30000);

test('앱 코드와 별도 npm 스크립트는 유지하고 생성 명령과 겹치면 중단한다', async () => {
  create('mobile', '--platforms', 'ios');
  const custom = file('src/app/index.tsx');
  writeFileSync(custom, '사용자 화면');
  const manifest = json('package.json');
  manifest.scripts.custom = 'echo custom';
  manifest.scripts['ios:build'] = 'echo blocked';
  write('package.json', manifest);
  await expect(run('add', target, 'xcode')).rejects.toThrow(/충돌/);
  expect(json('package.json')).toEqual(manifest);
  expect(existsSync(file('scripts/xcode.mjs'))).toBe(false);
  delete manifest.scripts['ios:build'];
  write('package.json', manifest);
  await run('add', target, 'xcode');
  expect(readFileSync(custom, 'utf8')).toBe('사용자 화면');
  expect(json('package.json').scripts).toMatchObject({
    custom: 'echo custom',
    'ios:build': 'node scripts/xcode.mjs build',
  });
});

test.each(['README.md', '.gitignore', 'app.json', 'fastlane/Fastfile'])(
  '기존 파일 충돌 시 다른 변경도 남기지 않는다 (%s)',
  async path => {
    create('mobile');
    if (path.startsWith('fastlane/')) {
      mkdirSync(file('fastlane'));
    }
    writeFileSync(file(path), '사용자 변경');
    const previous = files();
    await expect(run('add', target, 'fastlane')).rejects.toThrow(path);
    expectUnchanged(previous);
  }
);

test('새 도구가 쓰는 공용 스크립트는 원본만 허용하고 도구별 수정은 유지한다', async () => {
  create('mobile', '--delivery', 'xcode');
  writeFileSync(file('scripts/xcode.mjs'), '사용자 빌드');
  for (const path of ['scripts/delivery.mjs', 'scripts/check-native.mjs']) {
    const original = read(path);
    writeFileSync(file(path), '이전 킷의 스크립트');
    const previous = files();
    await expect(run('add', target, 'gradle')).rejects.toThrow(path);
    expectUnchanged(previous);
    writeFileSync(file(path), original);
  }
  writeFileSync(file('scripts/check-native.mjs'), '사용자 검사');
  await run('add', target, 'eas', '--eas', 'local');
  unlinkSync(file('scripts/delivery.mjs'));
  await expect(run('add', target, 'gradle')).rejects.toThrow(
    'scripts/delivery.mjs'
  );
  expect(existsSync(file('scripts/android.mjs'))).toBe(false);
  expect(read('scripts/xcode.mjs').toString()).toBe('사용자 빌드');
  expect(read('scripts/check-native.mjs').toString()).toBe('사용자 검사');
  expect(existsSync(file('scripts/eas.mjs'))).toBe(true);
}, 30000);

test('공지 패키지가 없는 Admin은 변경 없이 버전 확인과 프리셋 재사용을 안내한다', async () => {
  create('admin');
  const manifest = json('package.json');
  delete manifest.dependencies['@frontend-kit/core'];
  write('package.json', manifest);
  const lock = json('package-lock.json');
  delete lock.packages[''].dependencies['@frontend-kit/core'];
  delete lock.packages['node_modules/@frontend-kit/core'];
  delete lock.packages['vendor/core'];
  write('package-lock.json', lock);
  rmSync(file('vendor/core'), { recursive: true });
  const before = files();
  const report = await run('doctor', target);
  expect(report.ok).toBe(false);
  expect(report.lines.join('\n')).toMatch(/공지 API.+preset save/);
  await expect(run('add', target, 'a2ui')).rejects.toThrow(
    /package\.json.+킷 버전.+preset save/
  );
  const preset = join(directory, 'admin.json');
  await run('preset', 'save', target, preset);
  expect(JSON.parse(readFileSync(preset, 'utf8')).template).toBe('admin');
  expectUnchanged(before);
});

test('예전 앱은 원래 설정과 잠금을 확인한 뒤 새 생성 기록만 만든다', async () => {
  create('mobile', '--platforms', 'android');
  const original = read(record);
  unlinkSync(file(record));
  const previous = files();
  await expect(run('adopt', target, '--template', 'mobile')).rejects.toThrow();
  const flags = ['--template', 'mobile', '--platforms', 'android'];
  await run('adopt', target, ...flags, '--dry-run');
  expectUnchanged(previous);
  await run('adopt', target, ...flags);
  expect(read(record)).toEqual(original);
  await expect(run('adopt', target, ...flags)).rejects.toThrow(record);
  await run('add', target, 'gradle');
  expectCreated('mobile', ...flags.slice(2), '--delivery', 'gradle');
});

test('저장한 프리셋은 새 ID를 받고 기존 파일을 덮어쓰지 않는다', async () => {
  create(
    'mobile',
    '--display-name',
    '현장',
    '--scheme',
    'field',
    '--delivery',
    'fastlane',
    '--bundle-id',
    'io.example.work'
  );
  const path = join(directory, 'team.json');
  await run('preset', 'save', target, path);
  const bytes = readFileSync(path, 'utf8');
  expect(bytes).not.toMatch(/field|현장|io\.example|demo-app|demoapp/);
  expect(bytes).toContain('fastlane');
  await expect(run('preset', 'save', target, path)).rejects.toThrow('이미');
  expect(readFileSync(path, 'utf8')).toBe(bytes);
  const project = parseCreateArgs([
    'create',
    join(directory, 'new-app'),
    '--preset',
    path,
    '--bundle-id',
    'io.example.office',
  ]);
  expect(project.options.bundleId).toBe('io.example.office');
  expect(project.options.androidPackage).toBe('com.example.appnewapp');
  expect(project.options.displayName).toBeUndefined();
});

test.each([
  ['next', 'fastlane'],
  ['admin', 'xcode'],
  ['admin', 'notices'],
  ['mobile', 'notices,notices'],
  ['next', 'notices,gradle'],
  ['admin', 'a2ui', '--eas', 'local'],
  ['mobile', 'gradle'],
  ['mobile', 'fastlane', '--eas', 'local'],
  ['mobile', 'eas', '--eas', 'local', '--eas', 'cloud'],
  ['mobile', 'xcode,xcode'],
  ['mobile', 'a2ui'],
  ['mobile', 'xcode', 'fastlane'],
  ['mobile', 'eas', '--install'],
])('지원하지 않는 설정을 거부한다 (%s %s)', (template, ...args) => {
  const project = {
    name: 'app',
    ...parseOptions(
      [
        '--template',
        template,
        ...(template === 'mobile' ? ['--platforms', 'ios'] : []),
      ],
      'app'
    ),
  };
  expect(() => additions(project, args)).toThrow();
});

test('잘못된 구성과 계정 정보가 있는 파일의 내용은 출력하지 않는다', async () => {
  create('mobile');
  writeFileSync(file('package.json'), '{hidden-sample-data');
  await expect(run('add', target, 'fastlane')).rejects.toThrow(
    /^앱의 package\.json 파일을 확인해 주세요/
  );
  await expect(
    run('preset', 'save', target, join(directory, 'missing.json'))
  ).rejects.toThrow(/package\.json/);
  expect(existsSync(join(directory, 'missing.json'))).toBe(false);
  write('package.json', { name: 'other' });
  await expect(run('add', target, 'fastlane')).rejects.toThrow(/일치/);
  await expect(
    run('preset', 'save', target, join(directory, 'missing.json'))
  ).rejects.toThrow(/일치/);
});

test('연결된 앱 파일과 대상 폴더를 거부한다', async () => {
  create('mobile');
  const linked = join(directory, 'linked');
  symlinkSync(target, linked, 'dir');
  await expect(run('adopt', linked, '--template', 'mobile')).rejects.toThrow(
    /링크/
  );
  unlinkSync(file('package.json'));
  symlinkSync(file(record), file('package.json'));
  await expect(run('add', target, 'fastlane')).rejects.toThrow(/package\.json/);
});

test('doctor --json은 성공과 실패 모두 한 줄을 출력하고 앱과 이름을 보존한다', () => {
  create('next');
  function inspect(...args) {
    const before = files();
    const result = spawnSync(
      process.execPath,
      ['src/bin.mjs', 'doctor', ...args],
      {
        encoding: 'utf8',
        env: { ...process.env, npm_config_user_agent: 'npm/11.20.0' },
      }
    );
    expectUnchanged(before);
    expect(result.stderr).toBe('');
    expect(result.stdout).toMatch(/^[^\n]+\n$/);
    for (const text of [target, 'demo-app', 'fixture-only', 'unexpected'])
      expect(result.stdout).not.toContain(text);
    const report = JSON.parse(result.stdout);
    expect(result.status).toBe(report.ok ? 0 : 1);
    expect(report.version).toBe(1);
    return report;
  }
  const success = inspect(target, '--json');
  expect(success.ok).toBe(true);
  expect(success.template).toBe('next');
  expect(success.checks.every(item => item.status !== 'fail')).toBe(true);
  unlinkSync(file('package-lock.json'));
  const manifest = json('package.json');
  manifest.scripts.preinstall =
    "node -e \"require('node:fs').writeFileSync('unexpected','fixture-only')\"";
  write('package.json', manifest);
  const failure = inspect(target, '--json');
  expect(failure.ok).toBe(false);
  expect(failure.checks.filter(item => item.status === 'fail')).toEqual([
    expect.objectContaining({ id: 'project.lock' }),
  ]);
  write(record, { name: 'fixture-only' });
  const invalid = inspect(target, '--json');
  expect(invalid).toMatchObject({
    template: null,
    ok: false,
    checks: [{ id: 'project.metadata', status: 'fail' }],
  });
  for (const args of [
    ['--json'],
    [target, '--json', '--json'],
    [target, '--json', '--install'],
  ]) {
    expect(inspect(...args)).toMatchObject({
      template: null,
      ok: false,
      checks: [{ id: 'doctor.usage', status: 'fail' }],
    });
  }
}, 30000);

if (process.platform !== 'win32')
  test('Android 미리보기와 doctor의 판정은 같고 JSON 변경 계획은 도구를 실행하지 않는다', () => {
    const flags = ['--platforms', 'android', '--delivery', 'gradle'];
    create('mobile', ...flags);
    const before = files();
    const draft = join(directory, 'preview');
    const preview = [
      'create',
      draft,
      '--template',
      'mobile',
      ...flags,
      '--dry-run',
    ];
    const bin = join(directory, 'jdk/bin');
    const sdk = join(directory, 'sdk');
    const env = {
      ...process.env,
      npm_config_user_agent: 'npm/11.20.0',
      JAVA_HOME: dirname(bin),
      PATH: [bin, process.env.PATH].join(delimiter),
      ANDROID_HOME: sdk,
      ANDROID_SDK_ROOT: '',
    };
    const invoke = (code, ...args) => {
      const result = spawnSync(process.execPath, ['src/bin.mjs', ...args], {
        env,
        encoding: 'utf8',
      });
      expect(result.stderr).toBe('');
      expect(result.status).toBe(code);
      for (const value of [bin, sdk, 'private-output'])
        expect(result.stdout).not.toContain(value);
      return result.stdout;
    };
    mkdirSync(bin, { recursive: true });
    mkdirSync(join(sdk, 'platforms'), { recursive: true });
    const version =
      '#!/bin/sh\necho private-output >&2\necho "$*" >> "$0.log"\n';
    writeFileSync(join(bin, 'java'), version, { mode: 0o755 });
    writeFileSync(join(bin, 'javac'), version + 'exit 17\n', { mode: 0o755 });
    const plan = JSON.parse(invoke(0, ...preview, '--json'));
    expect(plan).toEqual({
      version: 1,
      command: 'create',
      ok: true,
      template: 'mobile',
      files: expect.arrayContaining([
        { path: 'scripts/android.mjs', action: 'create' },
      ]),
      requiresInstall: true,
    });
    expect(existsSync(join(bin, 'java.log'))).toBe(false);
    expect(existsSync(join(bin, 'javac.log'))).toBe(false);

    const report = JSON.parse(invoke(1, 'doctor', target, '--json'));
    expect(report).toMatchObject({ version: 1, ok: false, template: 'mobile' });
    const failures = report.checks.filter(item => item.status === 'fail');
    expect(failures).toMatchObject([
      { id: 'env.javac', hint: expect.stringContaining('javac -version') },
      {
        id: 'env.android-sdk',
        hint: expect.stringMatching(/Platform.*Build-Tools.*NDK/),
      },
    ]);
    const warnings = failures.map(item => `! ${item.label} · ${item.hint}`);
    for (const output of [invoke(0, ...preview), invoke(1, 'doctor', target)])
      expect(output.split('\n').filter(line => line.startsWith('! '))).toEqual(
        warnings
      );

    writeFileSync(join(bin, 'javac'), version);
    for (const file of [
      'platforms/android-36/android.jar',
      'build-tools/36/aapt2',
      'ndk/28/ndk-build',
    ]) {
      mkdirSync(dirname(join(sdk, file)), { recursive: true });
      writeFileSync(join(sdk, file), version, { mode: 0o755 });
    }
    const ready = JSON.parse(invoke(0, 'doctor', target, '--json'));
    expect(ready.ok).toBe(true);
    expect(invoke(0, ...preview)).toContain('✓ JDK\n✓ Android SDK');
    expect(
      readdirSync(sdk, { recursive: true }).some(file => file.endsWith('.log'))
    ).toBe(false);
    expect(existsSync(draft)).toBe(false);
    expectUnchanged(before);
  }, 30000);

async function plan(command, ...args) {
  const result = await run(command, target, ...args, '--dry-run', '--json');
  expect(result.lines).toHaveLength(1);
  const [output] = result.lines;
  for (const value of [target, 'demo-app', 'private-only', 'org.example.demo'])
    expect(output).not.toContain(value);
  const parsed = JSON.parse(output);
  expect(parsed).toMatchObject({ version: 1, command, ok: result.ok });
  return parsed;
}

function comparePlan(report, previous) {
  const actual = files();
  const changes = [...actual]
    .filter(([path, content]) => !previous.get(path)?.equals(content))
    .map(([path]) => ({
      path,
      action: previous.has(path) ? 'update' : 'create',
    }));
  const sorted = items =>
    [...items].sort((a, b) => a.path.localeCompare(b.path));
  expect([...previous.keys()].every(path => actual.has(path))).toBe(true);
  expect(sorted(report.files)).toEqual(sorted(changes));
  expect(report.requiresInstall).toBe(
    changes.some(item => item.path === 'package-lock.json')
  );
}

test.each([
  ['next', ['--style', 'scss'], ['a2ui,board']],
  ['admin', ['--ui', 'antd'], ['builder,mcp']],
  [
    'mobile',
    ['--bundle-id', 'org.example.demo', '--display-name', 'private-only'],
    ['eas,fastlane', '--eas', 'local,cloud'],
  ],
])(
  '%s 생성·등록·추가 계획과 적용한 파일이 일치한다',
  async (template, flags, features) => {
    const options = ['--template', template, ...flags];
    const creation = await plan('create', ...options);
    expect(creation).toMatchObject({
      ok: true,
      template,
      requiresInstall: true,
    });
    expect(existsSync(target)).toBe(false);
    create(template, ...flags);
    comparePlan(creation, new Map());

    unlinkSync(file(record));
    const legacy = files();
    const adoption = await plan('adopt', ...options);
    expect(adoption.files).toEqual([{ path: record, action: 'create' }]);
    expectUnchanged(legacy);
    await run('adopt', target, ...options);
    comparePlan(adoption, legacy);

    const before = files();
    const addition = await plan('add', ...features);
    expect(addition).toMatchObject({ ok: true, template });
    expectUnchanged(before);
    await run('add', target, ...features);
    comparePlan(addition, before);
    expect(await plan('add', ...features)).toMatchObject({
      ok: true,
      files: [],
      requiresInstall: false,
    });
  },
  30000
);

test('프로젝트 충돌과 입력 오류에서 경로나 파일을 노출하지 않고 계획 전체를 거부한다', async () => {
  create('next');
  write('README.md', { fixture: 'private-only' });
  const before = files();
  const conflict = await plan('add', 'a2ui');
  expect(conflict).toEqual({
    version: 1,
    command: 'add',
    ok: false,
    issue: 'plan.conflict',
  });
  expect(await plan('create', '--template', 'next')).toMatchObject({
    ok: false,
    issue: 'plan.input',
  });
  expect(await plan('adopt', '--template', 'next')).toMatchObject({
    ok: false,
    issue: 'plan.conflict',
  });
  const unavailable = await runProjectTool(
    ['add', target, 'a2ui', '--dry-run', '--json'],
    () => {
      throw new Error(target);
    }
  );
  expect(JSON.parse(unavailable.lines[0])).toEqual({
    version: 1,
    command: 'add',
    ok: false,
    issue: 'plan.template',
  });
  expectUnchanged(before);
});

test('실행 파일은 --json에서 미리보기 누락·중복과 설치 요청을 거부한다', () => {
  const commands = [
    ['create', target, '--template', 'next'],
    ['create', target, '--template', 'next', '--install', '--dry-run'],
    ['adopt', target, '--template', 'next', '--dry-run', '--json'],
    ['add', target, 'board', '--dry-run', '--dry-run'],
    ['add', target, 'board'],
  ];
  for (const argv of commands) {
    const result = spawnSync(
      process.execPath,
      ['src/bin.mjs', ...argv, '--json'],
      { encoding: 'utf8' }
    );
    expect(result.status).toBe(1);
    expect(result.stderr).toBe('');
    expect(JSON.parse(result.stdout)).toEqual({
      version: 1,
      command: argv[0],
      ok: false,
      issue: 'plan.usage',
    });
    expect(existsSync(target)).toBe(false);
  }
}, 30000);

test('실행 파일에서 도움말과 진단 결과에 맞는 종료 코드를 제공한다', () => {
  create('next');
  const call = (...args) =>
    spawnSync(process.execPath, ['src/bin.mjs', ...args], {
      encoding: 'utf8',
      env: { ...process.env, npm_config_user_agent: 'npm/11.20.0' },
    });
  expect(call('add', '--help').stdout).toContain('frontend-kit adopt');
  const status = call('doctor', target);
  expect(status.status).toBe(0);
  expect(status.stdout).toContain('package-lock.json');
  unlinkSync(file('package-lock.json'));
  expect(call('doctor', target).status).toBe(1);
  const bad = call('preset', 'save', target, join(directory, 'team.txt'));
  expect(bad.status).toBe(1);
  expect(bad.stderr).toContain('.json');
  expect(call('doctor').status).toBe(1);
  expect(call('add', target, '--install').status).toBe(1);
}, 30000);

test.each([
  [
    'next',
    ['--style', 'scss', '--ui', 'none', '--bundler', 'webpack'],
    ['live', 'assistant,openui', 'a2ui,board'],
  ],
  ['admin', ['--ui', 'antd'], ['mcp', 'a2ui', 'builder']],
  [
    'mobile',
    ['--style', 'nativewind', '--ui', 'reusables'],
    ['notices', 'board'],
  ],
])(
  '%s 기능을 나눠 추가한 결과가 처음부터 선택한 앱과 같고 진단과 프리셋을 통과한다',
  async (template, setup, groups) => {
    create(template, ...setup);
    const args = groups
      .join(',')
      .split(',')
      .map(key => '--' + key);
    for (const group of groups) {
      const before = files();
      const plan = await run('add', target, group, '--dry-run');
      expect(plan.lines[0]).toContain('예정');
      expectUnchanged(before);
      await run('add', target, group);
      const report = await run('doctor', target);
      expect(report.lines.filter(line => line.startsWith('!'))).toEqual([]);
    }
    expectCreated(template, ...setup, ...args);
    const before = files();
    expect((await run('add', target, groups.join(','))).lines[0]).toContain(
      '이미'
    );
    expectUnchanged(before);
    const preset = join(directory, 'options.json');
    await run('preset', 'save', target, preset);
    const options = JSON.parse(readFileSync(preset, 'utf8')).options;
    for (const arg of args) expect(options[arg.slice(2)]).toBe(true);
    unlinkSync(file(record));
    await run('adopt', target, '--template', template, ...setup, ...args);
    expectUnchanged(before);
  },
  90000
);

test.each(['next', 'mobile'])(
  '%s 이전 기본 앱은 board를 추가할 때 원본인 경계 설정만 갱신한다',
  async template => {
    create(template);
    const config = 'vendor/eslint-config/fsd.mjs';
    const original = read(config).toString();
    const previous = original.replace(
      "          '@frontend-kit/core/board',\n",
      ''
    );
    expect(previous).not.toEqual(original);
    writeFileSync(file(config), previous + '\n');
    const before = files();
    await expect(run('add', target, 'board')).rejects.toThrow(config);
    expectUnchanged(before);
    writeFileSync(file(config), previous);
    const plan = await run('add', target, 'board', '--dry-run');
    expect(plan.lines.join('\n')).toContain(config);
    expect(read(config).toString()).toBe(previous);
    await run('add', target, 'board');
    expectCreated(template, '--board');
  },
  60000
);

test('이전 Base UI 대화상자는 직접 수정하지 않은 원본만 갱신한다', async () => {
  create('next', '--ui', 'base');
  const fsd = 'vendor/eslint-config/fsd.mjs';
  writeFileSync(
    file(fsd),
    read(fsd).toString().replace("          '@frontend-kit/core/board',\n", '')
  );
  const dialog = 'vendor/ui/src/Dialog.tsx';
  const previous = read(dialog)
    .toString()
    .replace(/function labelFocusGuards\([\s\S]*?\n\}\n\n/, '')
    .replace('          ref={labelFocusGuards}\n', '');
  writeFileSync(file(dialog), previous + '\n');
  const edited = files();
  await expect(run('add', target, 'assistant')).rejects.toThrow(dialog);
  expectUnchanged(edited);

  writeFileSync(file(dialog), previous);
  const before = files();
  const plan = await run('add', target, 'assistant', '--dry-run');
  expect(plan.lines.join('\n')).toContain(dialog);
  expectUnchanged(before);
  await run('add', target, 'assistant');
  expectCreated('next', '--ui', 'base', '--assistant');
}, 60000);

test('이전 Webpack 설정을 수정했으면 호환 처리와 나머지 변경을 모두 중단한다', async () => {
  const flags = ['--bundler', 'webpack'];
  const project = create('next', ...flags, '--a2ui');
  const config = 'next.config.js';
  const layout = 'src/app/layout.tsx';
  const script = 'scripts/a2ui-zod.cjs';
  const base = projectEntries(get('next'), {
    ...project,
    options: { ...project.options, a2ui: false },
  });
  const webpack = base.find(
    ({ segments }) => segments.join('/') === config
  ).content;
  const fsd = 'vendor/eslint-config/fsd.mjs';
  writeFileSync(
    file(fsd),
    read(fsd).toString().replace("          '@frontend-kit/core/board',\n", '')
  );
  writeFileSync(
    file(layout),
    read(layout)
      .toString()
      .replace('mb-8 flex flex-wrap gap-x-5', 'mb-8 flex gap-5')
  );
  writeFileSync(
    file('README.md'),
    read('README.md')
      .toString()
      .replace(
        'Vite와 Webpack 앱은 `scripts/a2ui-zod.cjs`에서 SDK가 `ZodEffects`를 참조하기 전에 생성자가 있는지 확인합니다.',
        'SDK에서 Zod 4에 없는 `ZodEffects`를 참조해 빌드 경고가 표시될 수 있습니다.'
      )
  );
  unlinkSync(file(script));
  writeFileSync(file(config), webpack.toString() + '\n');
  const before = files();
  await expect(run('add', target, 'a2ui')).rejects.toThrow(config);
  expectUnchanged(before);
  writeFileSync(file(config), webpack);
  await run('add', target, 'a2ui');
  expectCreated('next', ...flags, '--a2ui');
}, 60000);

test('같은 잠금 파일이어도 설정과 알림 화면이 다르면 생성 기록을 쓰지 않는다', async () => {
  create('next');
  unlinkSync(file(record));
  const before = files();
  await expect(
    run('adopt', target, '--template', 'next', '--live')
  ).rejects.toThrow('src/app/live/page.tsx');
  expectUnchanged(before);
  await run('adopt', target, '--template', 'next');
  await run('add', target, 'live');
  unlinkSync(file(record));
  await expect(run('adopt', target, '--template', 'next')).rejects.toThrow(
    '--live'
  );
  expect(existsSync(file(record))).toBe(false);
  unlinkSync(file('src/app/api/live/route.ts'));
  await expect(
    run('adopt', target, '--template', 'next', '--live')
  ).rejects.toThrow('src/app/api/live/route.ts');
  expect(existsSync(file(record))).toBe(false);
}, 60000);

test.each([
  ['next', '--a2ui', 'src/app/a2ui/page.tsx'],
  ['next', '--notices', 'src/app/notices/[id]/page.tsx'],
  ['mobile', '--board', 'src/views/board/index.ts'],
  ['admin', '--mcp', 'mcp/preview.ts'],
])(
  '%s에서 %s 진입점이 없으면 생성 기록을 추가하지 않는다',
  async (template, flag, missing) => {
    create(template, flag);
    unlinkSync(file(record));
    unlinkSync(file(missing));
    const before = files();
    for (const mode of [[], ['--dry-run']])
      await expect(
        run('adopt', target, '--template', template, flag, ...mode)
      ).rejects.toThrow(missing);
    expectUnchanged(before);
  }
);

test('공개 API 진입점이 없는 Admin은 MCP 추가와 생성 기록 등록 전에 중단한다', async () => {
  create('admin');
  const api = 'src/app/api/index.ts';
  unlinkSync(file(api));
  const before = files();
  for (const mode of [[], ['--dry-run']])
    await expect(run('add', target, 'mcp', ...mode)).rejects.toThrow(api);
  expectUnchanged(before);
  const report = await run('doctor', target);
  expect(report.ok).toBe(false);
  expect(report.lines.join('\n')).toContain(api);
  unlinkSync(file(record));
  await expect(run('adopt', target, '--template', 'admin')).rejects.toThrow(
    api
  );
  expect(existsSync(file(record))).toBe(false);
});

test.each(['', '--mcp'])(
  'Admin은 편집기 없이도 공개 구성의 파일과 내보내기를 검사한다 %s',
  async flag => {
    create('admin', ...(flag ? [flag] : []));
    const contract = 'vendor/core/src/board.ts';
    unlinkSync(file(contract));
    const manifest = json('vendor/core/package.json');
    delete manifest.exports['./board'];
    write('vendor/core/package.json', manifest);
    const report = await run('doctor', target);
    expect(report.ok).toBe(false);
    expect(report.lines.join('\n')).toContain(contract);
    expect(report.lines.join('\n')).toContain(
      '@frontend-kit/core/board 공개 경로'
    );
  }
);
