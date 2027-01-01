import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';

import { diagnostics, environmentChecks } from './environment.mjs';

const ios = {
  template: 'mobile',
  options: { platforms: ['ios'], delivery: ['xcode'], eas: [] },
};

const android = {
  template: 'mobile',
  options: { platforms: ['android'], delivery: ['gradle'], eas: [] },
};

describe('Android 로컬 빌드 준비', () => {
  let root, sdk, bin;
  const platform = 'platforms/android-36/android.jar';
  const windows = process.platform === 'win32';
  const build = 'build-tools/36.0.0/aapt2' + (windows ? '.exe' : '');
  const ndk = 'ndk/28.0/ndk-build' + (windows ? '.cmd' : '');
  const check = (id, project = android) =>
    environmentChecks(project).find(item => item.id === 'env.' + id);

  beforeEach(() => {
    root = mkdtempSync(join(realpathSync(tmpdir()), 'kit android '));
    sdk = join(root, 'sdk');
    bin = join(root, 'jdk', 'bin');
    mkdirSync(join(sdk, 'platforms'), { recursive: true });
    mkdirSync(bin, { recursive: true });
    import.meta.jest.replaceProperty(process, 'env', {
      npm_config_user_agent: 'npm/11.20.0',
      PATH: bin,
      ANDROID_HOME: sdk,
    });
  });
  afterEach(() => {
    import.meta.jest.restoreAllMocks();
    rmSync(root, { recursive: true, force: true });
  });

  function installSdk(aapt = build, library = ndk) {
    for (const file of [platform, aapt, library]) {
      const path = join(sdk, file);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, 'fixture', {
        mode: file === platform ? 0o644 : 0o755,
      });
    }
  }

  test('빈 platforms 폴더에서 빠진 세 구성 요소를 모두 안내한다', () => {
    const result = check('android-sdk');
    expect(result.status).toBe('fail');
    for (const item of ['Platform', 'Build-Tools', 'NDK'])
      expect(result.hint).toContain(item);
    expect(result.hint).not.toContain(sdk);
    installSdk();
    expect(check('android-sdk').status).toBe('pass');
  });

  test.each([
    [platform, 'Platform'],
    [build, 'Build-Tools'],
    [ndk, 'NDK'],
  ])(
    '필수 파일 %s만 없거나 디렉터리이면 해당 항목만 안내한다',
    (file, label) => {
      installSdk();
      const path = join(sdk, file);
      rmSync(path);
      for (const directory of [false, true]) {
        if (directory) mkdirSync(path);
        const result = check('android-sdk');
        expect(result.status).toBe('fail');
        expect(result.hint.match(/Platform|Build-Tools|NDK/g)).toEqual([label]);
      }
    }
  );

  test('SDK의 실제 경로를 대조하고 ANDROID_HOME이 비어 있을 때만 대체 경로를 쓴다', () => {
    installSdk();
    const alias = join(root, 'alias');
    process.env.ANDROID_SDK_ROOT = join(sdk, platform);
    expect(check('android-sdk').hint).toContain('ANDROID_SDK_ROOT의 폴더');
    symlinkSync(sdk, alias, 'junction');
    process.env.ANDROID_SDK_ROOT = alias;
    expect(check('android-sdk').status).toBe('pass');
    process.env.ANDROID_HOME = root;
    expect(check('android-sdk').hint).toMatch(
      /ANDROID_HOME.*ANDROID_SDK_ROOT.*다른/
    );
    process.env.ANDROID_HOME = join(root, 'missing');
    expect(check('android-sdk').status).toBe('fail');
    process.env.ANDROID_HOME = '';
    expect(check('android-sdk').status).toBe('pass');
    delete process.env.ANDROID_SDK_ROOT;
    expect(check('android-sdk').hint).toContain('ANDROID_HOME');
  });

  test('Windows에서 aapt2.exe와 이전 ndk-bundle의 ndk-build.cmd를 찾는다', () => {
    const host = process.platform;
    try {
      Object.defineProperty(process, 'platform', { value: 'win32' });
      installSdk('build-tools/36/aapt2', 'ndk-bundle/ndk-build');
      expect(check('android-sdk').hint).toMatch(/Build-Tools.*NDK/);
      installSdk('build-tools/36/aapt2.exe', 'ndk-bundle/ndk-build.cmd');
      expect(check('android-sdk').status).toBe('pass');
    } finally {
      Object.defineProperty(process, 'platform', { value: host });
    }
  });

  if (windows) return;

  test('실행 권한과 android- 경로를 확인하고 여러 버전과 ndk-bundle을 지원한다', () => {
    installSdk();
    for (const file of [build, ndk]) chmodSync(join(sdk, file), 0o644);
    rmSync(join(sdk, platform));
    mkdirSync(join(sdk, 'platforms/other'));
    writeFileSync(join(sdk, 'platforms/other/android.jar'), 'fixture');
    expect(check('android-sdk').hint).toMatch(/Platform.*Build-Tools.*NDK/);
    installSdk('build-tools/37.0.0/aapt2', 'ndk-bundle/ndk-build');
    expect(check('android-sdk').status).toBe('pass');
  });

  function installJdk(directory = bin) {
    mkdirSync(directory, { recursive: true });
    for (const name of ['java', 'javac'])
      writeFileSync(
        join(directory, name),
        `#!/bin/sh
printf '%s\\n' "${name} $*" >> "$0.log"
echo "private output $0" >&2
[ -z "$JAVA_TOOL_OPTIONS" ] || exit 1
[ "$#" = 1 ] && [ "$1" = -version ]
`,
        { mode: 0o755 }
      );
  }

  test('같은 JDK의 두 도구에 -version만 전달하고 JAVA_HOME의 링크도 허용한다', () => {
    installJdk();
    process.env.JAVA_TOOL_OPTIONS = 'unused-fixture';
    expect(check('javac').status).toBe('pass');
    const alias = join(root, 'alias');
    symlinkSync(dirname(bin), alias, 'dir');
    process.env.JAVA_HOME = alias;
    process.env.PATH = join(alias, 'bin');
    expect(check('javac').status).toBe('pass');
    for (const name of ['java', 'javac'])
      expect(readFileSync(join(bin, name + '.log'), 'utf8')).toBe(
        (name + ' -version\n').repeat(2)
      );
  });

  test('java가 없거나 javac와 같은 파일이면 호출하지 않는다', () => {
    installJdk();
    rmSync(join(bin, 'java'));
    expect(check('javac').hint).toContain('java');
    symlinkSync(join(bin, 'javac'), join(bin, 'java'));
    expect(check('javac').hint).toContain('같은 JDK');
    expect(existsSync(join(bin, 'javac.log'))).toBe(false);
  });

  test('다른 JAVA_HOME이나 서로 다른 설치의 도구는 실행 전에 구분한다', () => {
    installJdk();
    const other = join(root, 'other', 'bin');
    installJdk(other);
    process.env.JAVA_HOME = dirname(other);
    expect(check('javac').hint).toMatch(/JAVA_HOME.*PATH/);
    delete process.env.JAVA_HOME;
    rmSync(join(bin, 'javac'));
    process.env.PATH = [bin, other].join(delimiter);
    expect(check('javac').hint).toMatch(/java.*javac.*같은 JDK/);
    expect(existsSync(join(bin, 'java.log'))).toBe(false);
    expect(existsSync(join(other, 'javac.log'))).toBe(false);
  });

  test('실행 권한 누락과 비정상 종료를 구분하고 도구 출력과 경로를 숨긴다', () => {
    installJdk();
    chmodSync(join(bin, 'javac'), 0o644);
    expect(check('javac').hint).toMatch(/javac.*실행 권한/);
    chmodSync(join(bin, 'javac'), 0o755);
    writeFileSync(join(bin, 'java'), '#!/bin/sh\necho "private $0"\nexit 17\n');
    const result = check('javac');
    expect(result.status).toBe('fail');
    expect(result.hint).toContain('java -version 실행 실패');
    expect(result.hint).not.toContain(root);
    expect(result.hint).not.toContain('private');
  });

  test('종료 신호를 무시하는 javac도 제한 시간이 지나면 중단한다', () => {
    installJdk();
    writeFileSync(
      join(bin, 'javac'),
      '#!/bin/sh\ntrap "" TERM\nexec /bin/sleep 15\n'
    );
    expect(check('javac').hint).toContain('javac -version 시간 초과');
  }, 10000);

  test('프로젝트 안의 실행 파일은 외부에서 링크해도 실행하지 않는다', () => {
    installJdk();
    const alias = join(root, 'external');
    symlinkSync(bin, alias, 'dir');
    const project = { ...android, target: dirname(bin) };
    for (const path of [bin, alias]) {
      process.env.PATH = path;
      expect(check('javac', project).status).toBe('fail');
    }
    expect(existsSync(join(bin, 'java.log'))).toBe(false);
    expect(existsSync(join(bin, 'javac.log'))).toBe(false);
  });

  test('작업 폴더와 node_modules의 실행 파일은 PATH에서 먼저 찾아도 실행하지 않는다', () => {
    installJdk();
    const local = join(root, 'node_modules', '.bin');
    mkdirSync(dirname(local));
    symlinkSync(bin, local, 'dir');
    process.env.PATH = [local, bin].join(delimiter);
    expect(check('javac').hint).toContain('프로젝트 외부');
    process.env.PATH = bin;
    import.meta.jest.spyOn(process, 'cwd').mockReturnValue(root);
    expect(check('javac').hint).toContain('프로젝트 외부');
    expect(existsSync(join(bin, 'java.log'))).toBe(false);
  });

  if (process.platform === 'darwin')
    test('설치 안내용 macOS 실행 파일을 가리키는 링크는 거부한다', () => {
      for (const name of ['java', 'javac'])
        symlinkSync('/usr/bin/' + name, join(bin, name));
      expect(check('javac').hint).toContain('macOS');
    });
});

test.each([
  ['setup', '초기 설정'],
  ['sdk', 'iOS SDK'],
])('설치된 Xcode의 준비 상태를 구분한다 (%s)', (status, hint) => {
  const lines = diagnostics(ios, {
    node: '26.13.1',
    npm: '11.20.0',
    has: () => true,
    xcode: () => status,
    xcodeInstalled: () => true,
  });
  expect(lines).not.toContain('✓ Xcode');
  expect(lines.find(line => line.startsWith('! Xcode'))).toContain(hint);
});

if (process.platform === 'darwin') {
  test('선택한 Xcode에서 초기 설정 상태만 조회하고 도구 출력을 숨긴다', () => {
    const root = mkdtempSync(join(tmpdir(), 'frontend-kit-xcode-'));
    const previous = process.env.DEVELOPER_DIR;
    try {
      const app = join(root, 'Test Xcode.app');
      const developer = join(app, 'Contents/Developer');
      const bin = join(developer, 'usr/bin');
      const script = join(bin, 'xcodebuild');
      const log = join(bin, 'called');
      mkdirSync(bin, { recursive: true });
      writeFileSync(
        script,
        `#!/bin/sh
cd "$(dirname "$0")" || exit 1
touch called
[ "$#" -eq 1 ] && [ "$1" = -checkFirstLaunchStatus ] || exit 1
echo "private details" >&2
[ -f ready ] || exit 69
`,
        { mode: 0o755 }
      );
      process.env.DEVELOPER_DIR = app + '/';
      expect(diagnostics(ios).join('\n')).toContain('iOS SDK');
      expect(existsSync(log)).toBe(false);
      mkdirSync(
        join(
          developer,
          'Platforms/iPhoneOS.platform/Developer/SDKs/iPhoneOS.sdk'
        ),
        { recursive: true }
      );
      diagnostics({
        template: 'mobile',
        options: { ...ios.options, delivery: ['eas'], eas: ['cloud'] },
      });
      expect(existsSync(log)).toBe(false);
      const pending = diagnostics(ios).join('\n');
      expect(existsSync(log)).toBe(true);
      expect(pending).toContain('초기 설정');
      expect(pending).not.toContain('private details');
      process.env.DEVELOPER_DIR = developer;
      writeFileSync(join(bin, 'ready'), '');
      expect(diagnostics(ios)).toContain('✓ Xcode');
    } finally {
      if (previous === undefined) delete process.env.DEVELOPER_DIR;
      else process.env.DEVELOPER_DIR = previous;
      rmSync(root, { recursive: true, force: true });
    }
  });
}
