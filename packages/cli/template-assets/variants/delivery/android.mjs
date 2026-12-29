import { lstatSync } from 'node:fs';
import { basename, join } from 'node:path';

import { fail, file, prebuild, required, root, run } from './delivery.mjs';

function build() {
  const key = file(
    required('ANDROID_KEYSTORE_PATH'),
    'ANDROID_KEYSTORE_PATH',
    true
  );
  const alias = required('ANDROID_KEY_ALIAS');
  if (
    basename(key).toLowerCase() === 'debug.keystore' ||
    alias.toLowerCase() === 'androiddebugkey'
  )
    fail('릴리스용 업로드 키를 지정하세요.');
  required('ANDROID_STORE_PASSWORD');
  required('ANDROID_KEY_PASSWORD');
  prebuild('android');
  const bundle = 'android/app/build/outputs/bundle/release/app-release.aab';
  const path = join(root, bundle);
  const previous = lstatSync(path, { throwIfNoEntry: false });
  if (previous && !previous.isFile()) fail('기존 AAB 경로를 확인하세요.');
  run(
    process.platform === 'win32' ? 'gradlew.bat' : './gradlew',
    [
      ':app:bundleRelease',
      '--init-script',
      '../scripts/release.gradle',
      '--no-configuration-cache',
      '--no-daemon',
      '--rerun-tasks',
    ],
    {
      cwd: join(root, 'android'),
      env: { ...process.env, ANDROID_KEYSTORE_PATH: key },
    }
  );
  file(path, 'AAB');
  if (previous && previous.mtimeMs === lstatSync(path).mtimeMs)
    fail('새로운 AAB가 생성되지 않았습니다.');
  process.stdout.write(`AAB ${bundle}\n`);
}

const [action, ...args] = process.argv.slice(2);
if (args.length) fail('추가 인수는 지원하지 않습니다.');
if (action === 'prebuild') prebuild('android');
else if (action === 'build') build();
else fail('android:prebuild 또는 android:build를 사용하세요.');
