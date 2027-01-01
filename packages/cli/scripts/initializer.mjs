import { execFileSync } from 'node:child_process';
import {
  constants,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';

import { assembleBundle, readTemplateFile } from './assembleTemplate.mjs';

const cli = dirname(import.meta.dirname);
const files = [
  'add',
  'androidEnvironment',
  'bin',
  'createProject',
  'doctor',
  'environment',
  'initialize',
  'lock',
  'matchPrevious',
  'options',
  'preset',
  'profile',
  'projectTools',
  'readConfig',
  'snapshot',
  'terminal',
  'wizard',
  'writeChanges',
  'variants/a2ui',
  'variants/applySurfaces',
  'variants/controls',
  'variants/delivery',
  'variants/extended',
  'variants/fastlane',
  'variants/mcp',
  'variants/native',
  'variants/notices',
  'variants/styles',
  'variants/surfaces',
  'variants/webui',
].map(name => `src/${name}.mjs`);

/** 설치된 npm을 사용하되 사용자 설정, 글로벌 bin 및 기존 캐시는 사용하지 않는다. */
export function offlineNpm(cwd, home, args) {
  const npm = process.env.npm_execpath;
  if (!npm) throw new Error('npm run 명령으로 실행하세요.');
  const bin = dirname(process.execPath);
  return execFileSync(process.execPath, [npm, ...args], {
    cwd,
    encoding: 'utf8',
    timeout: 120000,
    stdio: 'pipe',
    env: {
      HOME: home,
      USERPROFILE: home,
      PATH: [
        bin,
        ...(process.platform === 'win32' ? [] : ['/usr/bin', '/bin']),
      ].join(delimiter),
      SystemRoot: process.env.SystemRoot,
      ComSpec: process.env.ComSpec,
      TEMP: home,
      TMP: home,
      TMPDIR: home,
      npm_config_cache: join(home, 'cache'),
      npm_config_prefix: join(home, 'prefix'),
      npm_config_userconfig: join(home, 'user.npmrc'),
      npm_config_globalconfig: join(home, 'global.npmrc'),
      npm_config_offline: 'true',
      npm_config_update_notifier: 'false',
      npm_config_fund: 'false',
      npm_config_audit: 'false',
      npm_config_yes: 'false',
    },
  });
}

/** 원본 CLI의 이름과 배포 설정을 유지하고 별도의 비공개 초기화 패키지만 조립한다. */
export function packInitializer(destination) {
  const output = realpathSync(destination);
  const scratch = mkdtempSync(join(tmpdir(), 'frontend-kit-initializer-'));
  try {
    const root = join(scratch, 'package');
    const { version, engines } = JSON.parse(
      readTemplateFile(cli, 'package.json')
    );
    const manifest = {
      name: 'create-frontend-kit-preview',
      version,
      private: true,
      type: 'module',
      engines,
      bin: {
        'create-frontend-kit-preview': './src/initialize.mjs',
        'frontend-kit': './src/bin.mjs',
      },
      files: [...files, 'template.json'],
    };
    mkdirSync(join(root, 'src', 'variants'), { recursive: true });
    const commands = new Set(Object.values(manifest.bin));
    for (const path of files)
      writeFileSync(join(root, path), readTemplateFile(cli, path), {
        mode: commands.has(`./${path}`) ? 0o755 : 0o644,
      });
    writeFileSync(
      join(root, 'template.json'),
      JSON.stringify(assembleBundle())
    );
    writeFileSync(
      join(root, 'package.json'),
      JSON.stringify(manifest, null, 2) + '\n'
    );
    const [pack] = JSON.parse(
      offlineNpm(root, scratch, ['pack', '--ignore-scripts', '--json'])
    );
    const name = `${manifest.name}-${version}.tgz`;
    if (pack.filename !== name)
      throw new Error('초기화 패키지 이름이 일치하지 않습니다.');
    const archive = join(output, name);
    copyFileSync(join(root, name), archive, constants.COPYFILE_EXCL);
    return archive;
  } finally {
    rmSync(scratch, { force: true, recursive: true });
  }
}
