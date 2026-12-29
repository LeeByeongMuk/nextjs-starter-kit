import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { validateRecords } from '../src/lock.mjs';
import { applyNative } from '../src/variants/native.mjs';
import { assembleBase, readTemplateFile } from './assembleTemplate.mjs';

const cli = resolve(import.meta.dirname, '..');
const { files: original, packages: baseline } = assembleBase('mobile');
const asset = path => readTemplateFile(cli, 'template-assets/variants/' + path);

function resolveVariant(style, ui) {
  const files = new Map(original);
  const manifest = JSON.parse(files.get('package.json'));
  applyNative({
    template: 'mobile',
    options: { style, ui },
    files,
    manifest,
    asset,
  });
  const directory = realpathSync(
    mkdtempSync(join(tmpdir(), 'kit-mobile-dependencies-'))
  );
  try {
    for (const [name, bytes] of files) {
      if (!/^vendor\/[a-z-]+\/package\.json$/.test(name)) continue;
      const path = join(directory, name);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, bytes);
    }
    writeFileSync(join(directory, 'package.json'), JSON.stringify(manifest));
    const lockPath = join(directory, 'package-lock.json');
    writeFileSync(lockPath, original.get('package-lock.json'));
    for (const command of ['install', 'audit']) {
      execFileSync(
        process.execPath,
        [
          process.env.npm_execpath,
          command,
          '--prefix',
          '.',
          '--workspaces=false',
          '--package-lock-only',
          '--ignore-scripts',
          '--no-fund',
          '--registry=https://registry.npmjs.org/',
          ...(command === 'install' ? ['--no-audit'] : []),
        ],
        { cwd: directory, stdio: 'inherit' }
      );
    }
    const { packages } = JSON.parse(readFileSync(lockPath, 'utf8'));
    const records = {};
    for (const [path, info] of Object.entries(packages)) {
      if (
        !path.startsWith('node_modules/') ||
        info.link ||
        info.version === baseline[path]?.version
      )
        continue;
      records[path] = info;
    }
    validateRecords(records);
    return records;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

// 두 Tailwind 메이저를 워크스페이스에 같이 설치하지 않고 독립 앱의 차이만 기록한다.
const registry = {
  nativewind: resolveVariant('nativewind', 'kit'),
  uniwind: resolveVariant('uniwind', 'kit'),
  'react-native-paper': resolveVariant('stylesheet', 'paper'),
};
writeFileSync(
  join(cli, 'template-assets/variants/native-registry.json'),
  JSON.stringify(registry, null, 2) + '\n'
);
