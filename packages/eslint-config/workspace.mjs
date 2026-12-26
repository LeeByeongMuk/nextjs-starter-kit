import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';

import workspace from './rules/workspace-imports.mjs';

function readManifest(directory) {
  return JSON.parse(readFileSync(resolve(directory, 'package.json'), 'utf8'));
}

function listUnits(root, collection, kind) {
  const directory = resolve(root, collection);
  if (!existsSync(directory)) return [];

  return readdirSync(directory, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .filter(entry => existsSync(resolve(directory, entry.name, 'package.json')))
    .map(entry => {
      const unitDir = resolve(directory, entry.name);
      const manifest = readManifest(unitDir);
      return {
        name: manifest.name,
        directory: unitDir,
        kind,
        exports: Object.keys(manifest.exports ?? {}),
      };
    });
}

/** 워크스페이스와 독립 생성 앱의 로컬 패키지 공개 API를 확인한다. */
export default function workspaceConfig(consumerRoot, unsupportedImports = []) {
  const manifest = readManifest(consumerRoot);
  let root = consumerRoot;
  const possibleRoot = resolve(root, '../..');
  const possibleManifest = resolve(possibleRoot, 'package.json');
  const consumerCollection = relative(possibleRoot, root).split(sep)[0];
  if (
    ['apps', 'packages'].includes(consumerCollection) &&
    existsSync(possibleManifest)
  ) {
    const parent = readManifest(possibleRoot);
    if (parent.workspaces?.includes(`${consumerCollection}/*`))
      root = possibleRoot;
  }

  const units =
    root !== consumerRoot || manifest.workspaces
      ? [
          ...listUnits(root, 'apps', 'app'),
          ...listUnits(root, 'packages', 'package'),
        ]
      : [
          ...listUnits(root, 'vendor', 'package'),
          {
            directory: consumerRoot,
            kind: 'app',
            isRoot: true,
            name: manifest.name,
            exports: [],
          },
        ];

  return {
    plugins: { workspace },
    settings: { 'workspace/imports': { root, units, unsupportedImports } },
    rules: { 'workspace/imports': 'error' },
  };
}
