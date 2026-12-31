import { spawnSync } from 'node:child_process';
import { accessSync, constants, existsSync } from 'node:fs';
import { delimiter, isAbsolute, join } from 'node:path';

function available(name, env) {
  const suffixes =
    process.platform === 'win32' ? ['.exe', '.cmd', '.bat'] : [''];
  return (env.PATH ?? '')
    .split(delimiter)
    .filter(Boolean)
    .some(directory =>
      suffixes.some(suffix => {
        try {
          accessSync(join(directory, name + suffix), constants.X_OK);
          return true;
        } catch {
          return false;
        }
      })
    );
}

function xcodeStatus(env) {
  if (process.platform !== 'darwin') return false;
  const directory =
    env.DEVELOPER_DIR ||
    spawnSync('/usr/bin/xcode-select', ['-p'], {
      encoding: 'utf8',
      timeout: 2500,
    }).stdout?.trim();
  if (!directory || !isAbsolute(directory)) return false;
  const developer = /\.app\/*$/.test(directory)
    ? join(directory, 'Contents/Developer')
    : directory;
  const binary = join(developer, 'usr/bin/xcodebuild');
  if (!existsSync(binary)) return false;
  const sdk = join(
    developer,
    'Platforms/iPhoneOS.platform/Developer/SDKs/iPhoneOS.sdk'
  );
  if (!existsSync(sdk)) return 'sdk';
  const result = spawnSync(binary, ['-checkFirstLaunchStatus'], {
    stdio: 'ignore',
    timeout: 4000,
  });
  return result.status === 0 ? true : 'setup';
}

function xcodeHint(status, tools) {
  if (status === 'sdk') return '선택한 Xcode에 iOS SDK가 있는지 확인';
  if (status === 'setup')
    return '초기 설정 상태를 확인할 수 없습니다. 선택한 Xcode 앱에서 필요한 구성 요소 확인';
  return tools.xcodeInstalled?.()
    ? '설치됨 · Xcode 설정의 Command Line Tools 선택 또는 DEVELOPER_DIR 확인'
    : 'macOS에서 Xcode를 설치하고 Command Line Tools 경로 확인';
}

export function npmCommand(args, cwd, env = process.env) {
  const npm = env.npm_execpath;
  if (npm) return [process.execPath, [npm, ...args], { cwd }];
  if (process.platform === 'win32')
    return [
      env.ComSpec || 'cmd.exe',
      ['/d', '/s', '/c', 'npm', ...args],
      { cwd },
    ];
  return ['npm', args, { cwd }];
}

function npmVersion(env) {
  return (
    env.npm_config_user_agent?.match(/^npm\/(\S+)/)?.[1] ??
    spawnSync(...npmCommand(['--version'], process.cwd(), env).slice(0, 2), {
      encoding: 'utf8',
      timeout: 4000,
    }).stdout?.trim()
  );
}

function host() {
  const env = process.env;
  return {
    node: process.versions.node,
    npm: npmVersion(env),
    has: name => available(name, env),
    xcode: () => xcodeStatus(env),
    xcodeInstalled: () =>
      process.platform === 'darwin' &&
      existsSync(
        '/Applications/Xcode.app/Contents/Developer/usr/bin/xcodebuild'
      ),
    sdk: () =>
      [env.ANDROID_HOME, env.ANDROID_SDK_ROOT].some(
        directory => directory && existsSync(join(directory, 'platforms'))
      ),
  };
}

export function formatCheck({ status, label, hint, items }) {
  const prefix = { pass: '✓ ', fail: '! ', info: '안내 · ' };
  return (
    prefix[status] +
    [label, hint, items?.join(', ')].filter(Boolean).join(' · ')
  );
}

/** 설치 전에 필요한 도구만 표시하고 로그인이나 시스템 설정은 건드리지 않는다. */
export function diagnostics(project, tools) {
  return environmentChecks(project, tools).map(formatCheck);
}

// 실행 파일 하나로 판단할 수 없는 플랫폼 요구 사항의 고정 보고서 ID.
const platformIds = new Map([
  ['Xcode', 'xcode'],
  ['Android SDK', 'android-sdk'],
]);

export function environmentChecks({ template, options }, tools = host()) {
  const checks = [];
  const check = (label, ok, hint, id = platformIds.get(label)) => {
    if (!id) throw new Error('환경 점검 항목의 식별자가 필요합니다.');
    checks.push({
      id: 'env.' + id,
      label,
      status: ok ? 'pass' : 'fail',
      ...(!ok && { hint }),
    });
  };
  const tool = (command, label, hint) =>
    check(label, tools.has(command), hint, command);
  const version = value => (/^\d+\.\d+\.\d+$/.test(value) ? value : '');
  const node = version(tools.node);
  const npm = version(tools.npm);
  const [major, minor] = node.split('.').map(Number);
  check(
    `Node.js ${node}`.trim(),
    major === 26 || (major === 24 && minor >= 7),
    '24.7.0 이상인 24.x 또는 26.x로 전환',
    'node'
  );
  check(
    `npm ${npm}`.trim(),
    /^11\.20\.\d+$/.test(npm),
    'npm 11.20.x 설치',
    'npm'
  );
  tool('git', 'Git', '소스 관리에 필요합니다. Git을 설치하세요.');
  if (template !== 'mobile') return checks;
  const { platforms, delivery, eas } = options;
  const has = name => delivery.includes(name);
  const local = eas.includes('local') || has('fastlane');
  if (platforms.includes('ios') && (local || has('xcode'))) {
    const status = tools.xcode();
    check('Xcode', status === true, xcodeHint(status, tools));
    tool(
      'pod',
      'CocoaPods',
      '네이티브 의존성에 필요합니다. CocoaPods 설치 후 pod --version 확인'
    );
    if (eas.includes('local'))
      tool(
        'fastlane',
        'EAS Local용 Fastlane',
        '로컬 iOS 빌드를 위해 fastlane을 PATH에 추가'
      );
  }
  if (platforms.includes('android') && (local || has('gradle'))) {
    tool('javac', 'JDK', 'Android 빌드용 JDK 설치 후 JAVA_HOME 확인');
    check(
      'Android SDK',
      tools.sdk(),
      'Android Studio에서 SDK와 NDK 설치 후 ANDROID_HOME 확인'
    );
  }
  if (has('fastlane')) {
    tool('ruby', 'Ruby', 'Ruby 설치 후 ruby --version 확인');
    tool('bundle', 'Bundler', 'Bundler 설치 후 앱에서 bundle install 실행');
  }
  if (has('eas'))
    tool(
      'eas',
      'EAS CLI',
      'EAS 실행 전에 npm install --global eas-cli 로 설치'
    );
  return checks;
}

export function installPackages(target) {
  const [program, args, options] = npmCommand(
    ['ci', '--prefix', '.', '--workspaces=false'],
    target
  );
  const result = spawnSync(program, args, { ...options, stdio: 'inherit' });
  if (result.status !== 0)
    throw new Error(
      `의존성 설치가 중단되었습니다. 생성한 파일은 보존했습니다. ${target}에서 npm ci를 다시 실행하세요.`
    );
}
