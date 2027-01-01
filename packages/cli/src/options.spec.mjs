import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';

import { additions } from './add.mjs';
import { parseCreateArgs } from './createProject.mjs';
import { diagnostics, installPackages } from './environment.mjs';
import { help, parseOptions, summary } from './options.mjs';
import { presetBytes } from './preset.mjs';
import { Cancelled, terminal } from './terminal.mjs';
import { wizard } from './wizard.mjs';

const mobile = (...flags) =>
  parseOptions(['--template', 'mobile', ...flags], 'app');
const host = {
  node: '24.7.0',
  npm: '11.20.0',
  has: () => true,
  xcode: () => false,
  jdk: () => true,
  sdk: () => 'SDK 설치 확인',
};
let directory;
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'frontend-kit-options-'));
});
afterEach(() => rmSync(directory, { recursive: true, force: true }));

test.each([
  ['--platforms', 'ios,ios'],
  ['--platforms', 'android', '--delivery', 'xcode'],
  ['--platforms', 'ios', '--delivery', 'gradle'],
  ['--platforms', 'ios', '--android-package', 'com.app'],
  ['--platforms', 'android', '--bundle-id', 'com.app'],
  ['--eas', 'local'],
  ['--delivery', 'eas', '--eas', 'invalid'],
  ['--delivery', 'eas,eas'],
  ['--display-name', '\ntest'],
  ['--scheme', 'Demo'],
  ['--bundle-id', 'foo.$'],
  ['--android-package', 'app.2'],
  ['--android-package', 'com.example.class'],
  ['--android-package', 'com.public.app'],
  ['--android-package', 'app.true'],
  ['--id', 'bad'],
  ['--template', 'next'],
  ['--install', '--no-install'],
  ['--bundler', 'webpack'],
  ['--a2ui'],
  ['--ui', 'shadcn'],
  ['--style', 'tailwind'],
  ['--scheme'],
  ['--scheme', '--dry-run'],
  ['invalid'],
])('옵션 오류를 생성 전에 거부한다 (%s)', (...flags) =>
  expect(() => mobile(...flags)).toThrow()
);

test('호스트가 필요한 경우만 설치를 안내한다', () => {
  const local = mobile(
    '--delivery',
    'xcode,gradle,eas',
    '--eas',
    'local,cloud',
    '--install',
    '--bundle-id',
    'io.hello.app',
    '--android-package',
    'dev.hello_app'
  );
  expect(local.options.install).toBe(true);
  expect(summary(local)).toContain('io.hello.app');
  const result = diagnostics(local, host).join('\n');
  expect(result).toContain('Fastlane');
  expect(result).toContain('! Xcode');
  expect(result).toContain('! Android SDK');
  const unselected = diagnostics(local, {
    ...host,
    xcodeInstalled: () => true,
  }).join('\n');
  expect(unselected).toContain('! Xcode · 설치됨');
  expect(unselected).toContain('DEVELOPER_DIR');
  const active = diagnostics(local, {
    ...host,
    xcode: () => true,
    xcodeInstalled: () => true,
  }).join('\n');
  expect(active).toContain('✓ Xcode');
  expect(active).not.toContain('DEVELOPER_DIR');
  expect(result).toContain('✓ Node.js 24.7.0');
  const cloud = diagnostics(mobile('--delivery', 'eas'), host).join('\n');
  expect(cloud).toContain('EAS CLI');
  expect(cloud).not.toMatch(/Xcode|Fastlane|SDK|Bundler/);
  expect(
    diagnostics(
      { template: 'admin' },
      { ...host, node: '24.6.0', npm: '11.19.0' }
    ).join('\n')
  ).toMatch(/! Node.*\n! npm/);
  expect(help()).toMatch(/--no-install/);
});

function answers(texts, choices, multi = []) {
  const lines = [];
  const groups = [];
  return {
    lines,
    groups,
    write: line => lines.push(line),
    text: (_, initial) => texts.shift() || initial,
    select: (prompt, labels, initial) => {
      const answer = choices.shift() ?? initial;
      expect(labels).toHaveProperty(answer);
      return answer;
    },
    multi: (_, labels, initial = []) => {
      groups.push(Object.keys(labels));
      return multi.shift() ?? initial;
    },
  };
}

test('Android 환경 경고가 있어도 대화형 생성 설정을 확인할 수 있다', async () => {
  const ui = answers(
    ['my-app', directory],
    ['mobile', 'custom', 'stylesheet', 'kit', 'no', 'create'],
    [['android'], ['gradle']]
  );
  const tools = { ...host, jdk: () => 'JAVA_HOME 확인' };
  const project = await wizard(ui, parseCreateArgs, p => diagnostics(p, tools));
  const lines = diagnostics(project, tools);
  expect(lines).toContain('! JDK · JAVA_HOME 확인');
  expect(lines).toContain('! Android SDK · SDK 설치 확인');
  expect(ui.lines).toContain('\n필요한 개발 도구\n' + lines.join('\n'));
  expect(project.options.install).toBe(false);
  expect(existsSync(project.target)).toBe(false);
});

test('모바일 직접 설정이 명령행과 같은 결과를 낸다', async () => {
  const ui = answers(
    ['my-app', directory, '나의 앱', 'dev.my.app', 'myapp'],
    ['mobile', 'custom', 'uniwind', 'paper', 'no', 'create'],
    [[], ['ios'], ['eas', 'xcode'], ['cloud', 'local'], ['board']]
  );
  const project = await wizard(ui, parseCreateArgs, p => diagnostics(p, host));
  const equivalent = parseCreateArgs([
    'create',
    join(directory, 'my-app'),
    '--template',
    'mobile',
    '--style',
    'uniwind',
    '--ui',
    'paper',
    '--platforms',
    'ios',
    '--delivery',
    'xcode,eas',
    '--eas',
    'local,cloud',
    '--bundle-id',
    'dev.my.app',
    '--scheme',
    'myapp',
    '--display-name',
    '나의 앱',
    '--notices',
    '--board',
  ]);
  expect(project).toEqual(equivalent);
  expect(ui.groups.at(-1)).toEqual(['notices', 'board']);
  expect(project.options).toMatchObject({ notices: true, board: true });
  expect(existsSync(project.target)).toBe(false);
  expect(ui.lines.join(' ')).toContain('한 개 이상');
});
test('오류와 설정 수정을 허용하고 확인 전에는 쓰지 않는다', async () => {
  const ui = answers(
    [
      '../bad',
      'node_modules',
      directory,
      'demo',
      directory,
      'example',
      directory,
    ],
    [
      'next',
      'recommended',
      'next',
      'custom',
      'webpack',
      'scss',
      'none',
      'yes',
      'back',
      'admin',
      'recommended',
      'no',
      'create',
    ],
    [['a2ui', 'notices', 'board', 'assistant']]
  );
  const result = await wizard(ui, parseCreateArgs, () => []);
  expect(result.template).toBe('admin');
  expect(result.options.install).toBe(false);
  expect(ui.lines.join(' ')).toContain('Webpack');
  expect(ui.lines.join(' ')).toContain('SCSS Modules');
  expect(ui.lines.join(' ')).toContain('A2UI');
  expect(ui.lines.join(' ')).toContain('공개 공지 조회');
  expect(result.options.a2ui).toBe(false);
  expect(result.options.notices).toBeUndefined();
  expect(result.options.board).toBeUndefined();
  expect(result.options.assistant).toBeUndefined();
  expect(existsSync(join(directory, 'demo'))).toBe(false);
});

test.each([
  [
    'next',
    ['webpack', 'scss', 'none'],
    ['notices', 'board', 'a2ui', 'assistant', 'openui', 'live'],
    ['board', 'assistant', 'openui', 'live'],
  ],
  [
    'admin',
    ['tailwind', 'mui'],
    ['a2ui', 'builder', 'mcp'],
    ['builder', 'mcp'],
  ],
])(
  '%s 직접 설정에서 지원하는 기능만 골라 명령행과 같은 결과를 얻는다',
  async (template, choices, available, selected) => {
    const ui = answers(
      ['demo', directory],
      [template, 'custom', ...choices, 'no', 'create'],
      [selected]
    );
    const project = await wizard(ui, parseCreateArgs, () => []);
    expect(ui.groups).toEqual([available]);
    const flags = [
      '--template',
      template,
      ...(template === 'next' ? ['--bundler', 'webpack'] : []),
      '--style',
      choices.at(-2),
      '--ui',
      choices.at(-1),
      ...selected.map(key => `--${key}`),
    ];
    expect(project).toEqual(
      parseCreateArgs(['create', join(directory, 'demo'), ...flags])
    );
    expect(project.options.a2ui).toBe(false);
    for (const key of selected) {
      expect(project.options[key]).toBe(true);
      expect(help()).toContain(`--${key}`);
      expect(ui.lines.join('\n')).toContain(key);
    }
    expect(existsSync(project.target)).toBe(false);
  }
);

test.each([
  ['next', 'builder'],
  ['next', 'mcp'],
  ['admin', 'board'],
  ['admin', 'assistant'],
  ['admin', 'openui'],
  ['admin', 'live'],
  ['mobile', 'builder'],
  ['mobile', 'mcp'],
  ['mobile', 'assistant'],
  ['mobile', 'openui'],
  ['mobile', 'live'],
])(
  '%s에서 지원하지 않는 %s 기능은 생성과 추가 모두 거부한다',
  (template, key) => {
    const flags = ['--template', template];
    const project = { name: 'app', ...parseOptions(flags, 'app') };
    expect(() => parseOptions([...flags, `--${key}`], 'app')).toThrow(
      `--${key}`
    );
    expect(() => additions(project, [key])).toThrow('--add');
  }
);

test.each([
  [
    'next',
    ['--openui'],
    'board,live,assistant',
    { board: true, notices: true, live: true, assistant: true },
  ],
  ['admin', ['--a2ui'], 'mcp,builder', { builder: true, mcp: true }],
  [
    'mobile',
    ['--delivery', 'xcode'],
    'board,eas,notices',
    { board: true, notices: true, delivery: ['xcode', 'eas'], eas: ['cloud'] },
  ],
])(
  '%s 기능 추가는 기존 설정을 보존하고 중복 입력을 거부한다',
  (template, original, selection, extra) => {
    const app = (...flags) => ({
      name: 'app',
      ...parseOptions(['--template', template, ...flags], 'app'),
    });
    const project = app(...original);
    const { updated, dryRun } = additions(project, [selection, '--dry-run']);
    expect(dryRun).toBe(true);
    expect(project).toEqual(app(...original));
    expect(updated.options).toEqual({ ...project.options, ...extra });
    expect(additions(updated, [selection])).toEqual({ updated, dryRun: false });
    const [key] = selection.split(',');
    expect(() => additions(project, [`${selection},${key}`])).toThrow('중복');
    expect(() => app(`--${key}`, `--${key}`)).toThrow('중복');
  }
);

test.each(['live', 'assistant', 'openui'])(
  '%s만 선택하면 공지 조회와 게시글 검색은 추가하지 않는다',
  key => {
    const flags = ['--template', 'next'];
    const defaults = parseOptions(flags).options;
    expect(defaults).not.toHaveProperty(key);
    expect(parseOptions([...flags, `--${key}`]).options).toEqual({
      ...defaults,
      [key]: true,
    });
    expect(defaults.a2ui).toBe(false);
    expect(defaults).not.toHaveProperty('notices');
  }
);
test('Admin의 공개 API는 기본 제공하며 별도 공지 화면은 두 클라이언트만 선택한다', () => {
  expect(() =>
    parseCreateArgs([
      'create',
      join(directory, 'app'),
      '--template',
      'admin',
      '--notices',
    ])
  ).toThrow('--notices');
});

test.each([
  [[], false],
  [['next', 'recommended', 'yes'], true],
])(
  '오프라인에서는 설치를 미리 선택하지 않고 직접 선택은 존중한다 %j',
  async (choices, install) => {
    const ui = answers(['app', directory], choices);
    const project = await wizard(ui, parseCreateArgs, () => [], true);
    expect(project.options.install).toBe(install);
    expect(ui.lines.join('\n')).toContain('캐시에 있는 의존성만');
    expect(existsSync(join(directory, 'app'))).toBe(false);
  }
);

test('추천 설치와 최종 취소를 구분한다', async () => {
  const ui = answers(
    ['app', directory],
    ['next', 'recommended', 'yes', 'cancel']
  );
  await expect(wizard(ui, parseCreateArgs, () => [])).rejects.toThrow(
    Cancelled
  );
  expect(existsSync(join(directory, 'app'))).toBe(false);
  expect(
    (await wizard(answers(['app', directory], []), parseCreateArgs, () => []))
      .options.install
  ).toBe(true);
});
test('터미널 입력, 방향키, 공백, 취소 뒤 원래 모드를 복원한다', async () => {
  const input = new PassThrough();
  input.isRaw = false;
  input.setRawMode = value => {
    input.isRaw = value;
  };
  const ui = terminal(input, new PassThrough());
  const line = ui.text('이름');
  input.write('hello\r');
  expect(await line).toBe('hello');
  const choices = { a: 'A', b: 'B' };
  const select = ui.select('종류', choices, 'a');
  input.write('\x1b[A\r');
  expect(await select).toBe('b');
  const choose = ui.multi('도구', choices, ['a']);
  input.write(' \x1b[B \r');
  expect(await choose).toEqual(['b']);
  const stop = ui.select('취소', choices, 'a');
  input.write('\x03');
  await expect(stop).rejects.toThrow(Cancelled);
  expect(input.isRaw).toBe(false);
  input.destroy();
});
test('CI의 누락된 인자, 도움말과 설정 미리보기는 설치하지 않는다', () => {
  const call = (...args) =>
    spawnSync(process.execPath, ['src/bin.mjs', 'create', ...args], {
      encoding: 'utf8',
      env: { ...process.env, CI: 'true' },
    });
  expect(call().status).toBe(1);
  expect(call('--help').stdout).toContain('--delivery');
  const target = join(directory, 'app');
  const result = call(target, '--template', 'next', '--install', '--dry-run');
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('Turbopack');
  expect(existsSync(target)).toBe(false);
});
test('설치 실패 시 작업 파일을 남기고 재실행 방법을 안내한다', () => {
  const npm = process.env.npm_execpath;
  const stub = join(directory, 'install.cjs');
  try {
    process.env.npm_execpath = stub;
    writeFileSync(stub, `process.exit(process.argv[2] === 'ci' ? 0 : 2)`);
    installPackages(directory);
    writeFileSync(stub, 'process.exit(1)');
    expect(() => installPackages(directory)).toThrow(/npm ci/);
    expect(existsSync(stub)).toBe(true);
  } finally {
    if (npm) process.env.npm_execpath = npm;
    else delete process.env.npm_execpath;
  }
});

test('Fastlane 자체 설정과 EAS 설치 조건은 별개다', () => {
  const lines = diagnostics(
    mobile('--platforms', 'ios', '--delivery', 'fastlane'),
    host
  ).join('\n');
  expect(lines).toContain('Bundler');
  expect(lines).toContain('Xcode');
  expect(lines).not.toMatch(/EAS|Android/);
});

test('웹에서 스타일 이름과 템플릿 범위를 검사한다', () => {
  const next = ['--template', 'next', '--style'];
  expect(() => parseOptions([...next, 'css'])).toThrow('--style');
  expect(() => parseOptions([...next, 'scss,tailwind'])).toThrow('--style');
  expect(help()).toContain('--style tailwind|css-modules|scss');
  expect(parseOptions(['--template', 'admin']).options.style).toBe('tailwind');
});

test.each(['next', 'admin'])(
  '%s UI와 스타일 조합을 파일 생성 전에 검증한다',
  template => {
    const web = (...flags) =>
      parseOptions(['--template', template, ...flags], 'test');
    expect(web().options.ui).toBe('kit');
    expect(web('--ui', 'none', '--style', 'scss').options.ui).toBe('none');
    for (const ui of ['shadcn', 'mui', 'antd', 'base']) {
      expect(web('--ui', ui).options.ui).toBe(ui);
      for (const style of ['scss', 'css-modules']) {
        expect(() => web('--ui', ui, '--style', style)).toThrow(
          '--style tailwind'
        );
      }
    }
    expect(() => web('--ui', 'paper')).toThrow('--ui');
  }
);

test('모바일 전용 UI와 스타일의 호환성을 검증한다', () => {
  const defaults = mobile();
  expect(defaults.options).toMatchObject({ style: 'stylesheet', ui: 'kit' });
  expect(summary(defaults)).toContain('StyleSheet');
  expect(() => mobile('--ui', 'reusables')).toThrow('nativewind 또는 uniwind');
  for (const style of ['nativewind', 'uniwind']) {
    const project = mobile('--style', style, '--ui', 'reusables');
    expect(summary(project)).toContain('React Native Reusables');
    expect(project.options.style).toBe(style);
  }
});

test('프리셋을 열어 새 앱의 이름·식별자만 다시 받고 생성 전 선택을 확인한다', async () => {
  const preset = join(directory, 'profile.json');
  writeFileSync(
    preset,
    presetBytes({
      name: 'first',
      ...mobile(
        '--platforms',
        'ios',
        '--delivery',
        'fastlane,xcode',
        '--display-name',
        '테스트'
      ),
    })
  );
  const ui = answers(
    ['second', directory, preset, '새 서비스', 'dev.my.app', 'second'],
    ['preset', 'no', 'create']
  );
  const project = await wizard(ui, parseCreateArgs, () => []);
  expect(project.options).toMatchObject({
    platforms: ['ios'],
    delivery: ['xcode', 'fastlane'],
    displayName: '새 서비스',
    bundleId: 'dev.my.app',
    scheme: 'second',
    install: false,
  });
  expect(ui.lines.join(' ')).toContain('새 서비스');
  expect(existsSync(project.target)).toBe(false);
});

test('프리셋 입력을 취소하면 재시도 질문으로 돌아가지 않는다', async () => {
  const ui = answers(['demo', directory], ['preset']);
  const prompt = ui.text;
  ui.text = async (label, initial) => {
    if (label.includes('프리셋')) throw new Cancelled();
    return prompt(label, initial);
  };
  await expect(wizard(ui, parseCreateArgs, () => [])).rejects.toThrow(
    Cancelled
  );
});
