import { readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

import {
  config,
  fail,
  file,
  output,
  root,
  run,
  runWrapper,
} from './delivery.mjs';

const [platform, mode, ...args] = process.argv.slice(2);
const { build, submit } = JSON.parse(
  readFileSync(join(root, 'eas.json'), 'utf8')
);
if (!['ios', 'android'].includes(platform) || !submit.production[platform])
  fail('EAS 플랫폼을 확인하세요.');
config(platform);
const extension = platform === 'ios' ? 'ipa' : 'aab';
const artifacts = {
  ios: /^build\/eas-ios-[\w-]+\/app\.ipa$/,
  android: /^build\/eas-android-[\w-]+\/app\.aab$/,
};

function submitSource() {
  if (args.length === 2 && args[0] === '--path' && build.local) {
    // 파일 시스템에서 읽은 경로가 아니라 형식을 확인한 인수만 명령에 전달한다.
    const name = args[1].split(sep).join('/');
    if (artifacts[platform].test(name)) {
      file(resolve(root, name), 'EAS');
      return ['--path', name];
    }
  }
  if (
    args.length === 2 &&
    args[0] === '--id' &&
    build.cloud &&
    /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(args[1])
  )
    return args;
  fail('제출할 EAS 빌드의 경로나 ID를 README.md에서 확인하세요.');
}

function buildApp() {
  if (args.length || !['local', 'cloud'].includes(mode) || !build[mode])
    fail('선택한 EAS 빌드 방식과 인수를 확인하세요.');
  const flags = ['build', '--platform', platform, '--profile', mode];
  if (mode === 'cloud') return runWrapper('eas', flags);
  if (
    process.platform === 'win32' ||
    (platform === 'ios' && process.platform !== 'darwin')
  )
    fail(
      'EAS 로컬 빌드는 iOS에서 macOS, Android에서 macOS 또는 Linux가 필요합니다.'
    );
  const path = join(output(`eas-${platform}`), `app.${extension}`);
  run('eas', [...flags, '--local', '--output', path]);
  file(path, 'EAS');
  process.stdout.write(`EAS ${relative(root, path)}\n`);
}

if (mode === 'submit') {
  const flags = [
    'submit',
    '--platform',
    platform,
    '--profile',
    'production',
    ...submitSource(),
  ];
  if (platform === 'ios') flags.push('--no-auto-testflight-setup');
  runWrapper('eas', flags);
} else {
  buildApp();
}
