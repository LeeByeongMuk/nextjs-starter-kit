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

export function run(command, args, { cwd = root, env = process.env } = {}) {
  const batch =
    process.platform === 'win32' && /^(eas|gradlew.bat)$/.test(command);
  if (batch && args.some(arg => !/^[\w./:-]+$/.test(arg)))
    fail('Windows 명령에 허용되지 않는 인수가 있습니다.');
  const { error, status } = spawnSync(
    batch ? 'cmd.exe' : command,
    batch ? ['/d', '/s', '/c', command, ...args] : args,
    { cwd, env, stdio: 'inherit' }
  );
  if (error)
    fail(`${command} 실행 실패. 설치와 권한을 확인하세요 (${error.code}).`);
  if (status !== 0) process.exit(status ?? 1);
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
