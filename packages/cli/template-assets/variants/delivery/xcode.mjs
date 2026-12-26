import { readdirSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';

import {
  fail,
  file,
  output,
  prebuild,
  required,
  root,
  run,
} from './delivery.mjs';

function findOne(directory, suffix) {
  const matches = readdirSync(directory).filter(name => name.endsWith(suffix));
  if (matches.length !== 1)
    fail(`${relative(root, directory)} 아래에 ${suffix} 하나가 필요합니다.`);
  return join(directory, matches[0]);
}

function build(workspace, team) {
  const dir = output('xcode');
  const archive = join(dir, 'App.xcarchive');
  const destination = join(dir, 'export');
  run('xcodebuild', [
    '-workspace',
    workspace,
    '-scheme',
    basename(workspace, '.xcworkspace'),
    '-configuration',
    'Release',
    '-destination',
    'generic/platform=iOS',
    '-archivePath',
    archive,
    `DEVELOPMENT_TEAM=${team}`,
    'archive',
  ]);
  run('xcodebuild', [
    '-exportArchive',
    '-archivePath',
    archive,
    '-exportOptionsPlist',
    join(import.meta.dirname, 'ExportOptions.plist'),
    '-exportPath',
    destination,
  ]);
  const ipa = file(findOne(destination, '.ipa'), 'IPA');
  process.stdout.write(`IPA ${relative(root, ipa)}\n`);
}

function upload(input) {
  if (!input?.endsWith('.ipa')) fail('업로드할 IPA 경로를 지정하세요.');
  const ipa = file(resolve(root, input), 'IPA');
  const id = required('ASC_KEY_ID', /^[A-Z0-9]{10}$/);
  const issuer = required(
    'ASC_ISSUER_ID',
    /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i
  );
  const key = file(required('ASC_KEY_PATH'), 'ASC_KEY_PATH', true);
  if (basename(key) !== `AuthKey_${id}.p8`)
    fail('ASC_KEY_PATH의 파일 이름과 ASC_KEY_ID를 확인하세요.');
  run(
    'xcrun',
    [
      'altool',
      '--upload-app',
      '-f',
      ipa,
      '--platform',
      'ios',
      '--api-key',
      id,
      '--api-issuer',
      issuer,
    ],
    { env: { ...process.env, API_PRIVATE_KEYS_DIR: dirname(key) } }
  );
}

if (process.platform !== 'darwin')
  fail('iOS 로컬 작업에는 macOS와 Xcode가 필요합니다.');
const [action, ...args] = process.argv.slice(2);
if (action === 'upload' && args.length === 1) {
  upload(args[0]);
} else if (['prebuild', 'xcode', 'build'].includes(action) && !args.length) {
  const team =
    action === 'build' && required('APPLE_TEAM_ID', /^[A-Z0-9]{10}$/);
  prebuild('ios');
  if (action !== 'prebuild') {
    const workspace = findOne(join(root, 'ios'), '.xcworkspace');
    if (action === 'xcode') run('open', ['-a', 'Xcode', workspace]);
    else build(workspace, team);
  }
} else {
  fail(
    '명령을 확인하세요. 업로드는 npm run ios:upload -- <IPA 경로>로 실행하세요.'
  );
}
