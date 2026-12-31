import { spawnSync } from 'node:child_process';
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
} from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

export const root = resolve(import.meta.dirname, '..');

export function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

function finish(command, { error, status }) {
  if (error)
    fail(`${command} 실행 실패. 설치와 권한을 확인하세요 (${error.code}).`);
  if (status !== 0) process.exit(status ?? 1);
}

// Node와 Xcode에는 공백을 포함한 절대 경로를 그대로 한 인수로 전달한다.
export function run(command, args, { cwd = root, env = process.env } = {}) {
  finish(
    command,
    spawnSync(command, args, { cwd, env, stdio: 'inherit', shell: false })
  );
}

// Windows에서 배치 파일로 설치되는 두 도구만 cmd.exe로 실행한다.
export function runWrapper(tool, args, { cwd = root, env = process.env } = {}) {
  if (tool !== 'gradle' && tool !== 'eas')
    fail('지원하지 않는 빌드 도구입니다.');
  if (process.platform !== 'win32')
    return run(tool === 'gradle' ? './gradlew' : 'eas', args, { cwd, env });

  const script = tool === 'gradle' ? 'gradlew.bat' : 'eas';
  const words = args.map(arg => {
    if (typeof arg !== 'string' || !/^[\w./:-]+$/.test(arg))
      fail('Windows 명령에 허용되지 않는 인수가 있습니다.');
    return arg;
  });
  finish(
    script,
    spawnSync('cmd.exe', ['/d', '/s', '/c', script, ...words], {
      cwd,
      env,
      stdio: 'inherit',
      shell: false,
    })
  );
}

export function required(name, pattern) {
  const value = process.env[name];
  if (!value?.trim() || (pattern && !pattern.test(value)))
    fail(`${name} 환경 변수를 확인하세요.`);
  return value;
}

function outsideRoot(path) {
  const rel = relative(root, path);
  return isAbsolute(rel) || rel === '..' || rel.startsWith(`..${sep}`);
}

export function file(path, label, external = false) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat?.isFile() || !stat.size) fail(`${label} 파일을 확인하세요.`);
  const real = realpathSync(path);
  if (
    outsideRoot(real) !== external ||
    (external
      ? !isAbsolute(path) || !outsideRoot(path)
      : real !== resolve(path))
  )
    fail(`${label} 파일 경로를 확인하세요.`);
  return real;
}

export function output(prefix) {
  const build = join(root, 'build');
  mkdirSync(build, { recursive: true });
  if (!lstatSync(build).isDirectory()) fail('build 경로를 확인하세요.');
  return mkdtempSync(join(build, `${prefix}-`));
}

export function config(platform) {
  const { expo } = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8'));
  const settings = expo[platform];
  const valid =
    platform === 'ios'
      ? settings?.bundleIdentifier && /^[1-9]\d*$/.test(settings.buildNumber)
      : settings?.package &&
        Number.isInteger(settings.versionCode) &&
        settings.versionCode > 0 &&
        settings.versionCode <= 2100000000;
  if (!expo.platforms.includes(platform) || !valid)
    fail(`app.json의 ${platform} 식별자와 빌드 번호를 확인하세요.`);
  return settings;
}

export function prebuild(platform) {
  config(platform);
  const folder = lstatSync(join(root, platform), { throwIfNoEntry: false });
  if (folder && !folder.isDirectory()) fail(`${platform} 경로를 확인하세요.`);
  if (folder) run(process.execPath, ['scripts/check-native.mjs', platform]);
  run(process.execPath, [
    join(root, 'node_modules/expo/bin/cli'),
    'prebuild',
    '--platform',
    platform,
    '--no-clean',
  ]);
}
