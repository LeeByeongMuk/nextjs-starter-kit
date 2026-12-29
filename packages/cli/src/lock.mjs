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
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

import { npmCommand } from './environment.mjs';

const nextPackages =
  /^(?:next|@next|eslint-config-next|@tanstack\/(?:eslint-plugin-query|react-query|react-query-devtools|query-core)|msw|@msw)(?:\/|$)/;
const adminPackages =
  /^(?:vite|@vitejs|react-router|react-router-dom|@react-router)(?:\/|$)/;
const mobilePackages =
  /^(?:expo|@expo|react-native|@react-native|@frontend-kit\/ui-native)(?:-|\/|$)/;
const forbidden = {
  next: [adminPackages, mobilePackages],
  admin: [nextPackages, mobilePackages],
  mobile: [
    nextPackages,
    adminPackages,
    /^(?:@frontend-kit\/ui|sonner|playwright|@tanstack\/react-table)(?:\/|$)/,
  ],
};
const forbiddenPackages =
  /(?:^|\/)(?:next-auth|@auth|@toast-ui|@msw\/serve|express)(?:\/|$)/;

function invalidNativeStyle(path, manifest, dependency) {
  const name = path.split('node_modules/').at(-1);
  if (name === 'tailwindcss') {
    const expected = manifest.dependencies.uniwind
      ? manifest.dependencies.tailwindcss
      : manifest.dependencies.nativewind
        ? manifest.devDependencies.tailwindcss
        : undefined;
    return !expected || dependency.version !== expected;
  }
  if (!name.startsWith('@tailwindcss/')) return false;
  return (
    !manifest.dependencies.uniwind ||
    !/^@tailwindcss\/(?:node|oxide(?:-[a-z0-9-]+)?)$/.test(name) ||
    dependency.version !== manifest.dependencies.tailwindcss
  );
}

function json(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

export function resolveLock(template, manifest, vendors, seed) {
  const directory = realpathSync(
    mkdtempSync(join(tmpdir(), 'frontend-kit-lock-'))
  );
  try {
    writeFileSync(join(directory, 'package.json'), json(manifest));
    writeFileSync(join(directory, 'package-lock.json'), json(seed));
    for (const [name, vendor] of Object.entries(vendors)) {
      if (!/^[a-z][a-z0-9-]*$/.test(name))
        throw new Error('허용하지 않는 로컬 패키지 경로입니다.');
      const path = join(directory, 'vendor', name);
      mkdirSync(path, { recursive: true });
      writeFileSync(join(path, 'package.json'), json(vendor));
    }

    // npm의 resolver가 정확한 잠금 버전과 platform optional dependencies를 지키며 사용하지 않는 항목을 제거한다.
    const [command, args, options] = npmCommand(
      [
        'install',
        '--prefix',
        '.',
        '--workspaces=false',
        '--package-lock-only',
        '--ignore-scripts',
        '--offline',
        '--cache',
        '.npm-cache',
        '--no-audit',
        '--no-fund',
      ],
      directory
    );
    execFileSync(command, args, { ...options, stdio: 'pipe' });

    const lock = JSON.parse(
      readFileSync(join(directory, 'package-lock.json'), 'utf8')
    );
    validateLock(template, manifest, vendors, lock);
    return Buffer.from(json(lock));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

function validateLock(template, manifest, vendors, lock) {
  const a2ui =
    template !== 'mobile' &&
    manifest.dependencies['@a2ui/react'] &&
    manifest.dependencies['@a2ui/web_core'] &&
    lock.packages['node_modules/@a2ui/markdown-it']?.dependencies?.dompurify;
  const vendorPaths = Object.keys(vendors).map(name => `vendor/${name}`);
  for (const [path, dependency] of Object.entries(lock.packages)) {
    const allowedPath =
      path === '' ||
      path.startsWith('node_modules/') ||
      vendorPaths.some(
        vendor => path === vendor || path.startsWith(`${vendor}/node_modules/`)
      );
    const allowedResolution =
      !dependency.resolved ||
      (dependency.link
        ? vendorPaths.includes(dependency.resolved)
        : dependency.resolved.startsWith('https://registry.npmjs.org/'));
    if (
      !allowedPath ||
      path.split('/').includes('..') ||
      !allowedResolution ||
      forbiddenPackages.test(path) ||
      (template === 'mobile' &&
        invalidNativeStyle(path, manifest, dependency)) ||
      (/(?:^|\/)(?:dompurify|@a2ui)(?:\/|$)/.test(path) && !a2ui) ||
      forbidden[template].some(pattern =>
        pattern.test(path.split('node_modules/').at(-1))
      )
    ) {
      throw new Error(`독립 앱에서 허용하지 않는 잠금 항목입니다: ${path}`);
    }
  }
}

export function validateRecords(records) {
  for (const [path, item] of Object.entries(records)) {
    const index = path.lastIndexOf('/node_modules/');
    const parent = index > 0 ? records[path.slice(0, index)] : undefined;
    const bundled =
      item.inBundle &&
      !item.resolved &&
      parent?.integrity &&
      parent.bundleDependencies?.includes(
        path.slice(index + '/node_modules/'.length)
      );
    if (
      !path.startsWith('node_modules/') ||
      path.split('/').some(part => !part || part === '..' || part === '.') ||
      /[\\:\0]/.test(path) ||
      item.link ||
      (!bundled &&
        (!item.resolved?.startsWith('https://registry.npmjs.org/') ||
          !item.integrity))
    )
      throw new Error(`선택 의존성의 경로와 출처를 확인하세요. ${path}`);
  }
}

// 선택한 패키지가 같은 파일을 루트로 끌어올리면 바로 한 단계 아래에 남은 복사본을 제거한다.
function mergeRecords(packages, records) {
  validateRecords(records);
  for (const [path, item] of Object.entries(packages)) {
    const [, nested, child] = path.split('/node_modules/');
    if (!nested || child || !item.integrity || item.inBundle) continue;
    const shared = records['node_modules/' + nested];
    if (
      shared?.integrity === item.integrity &&
      !item.dependencies &&
      !item.peerDependencies &&
      !item.optionalDependencies
    )
      delete packages[path];
  }
  Object.assign(packages, records);
}

export function updateLock({ template, manifest, files }, registry) {
  const seed = JSON.parse(files.get('package-lock.json'));
  const original = seed.packages[''];
  if (
    ['dependencies', 'devDependencies'].every(key =>
      isDeepStrictEqual(original[key], manifest[key])
    )
  )
    return;
  const vendors = {};
  for (const [path, content] of files) {
    const name = path.match(/^vendor\/([a-z][a-z0-9-]*)\/package\.json$/)?.[1];
    if (name) vendors[name] = JSON.parse(content);
  }
  for (const [name, records] of Object.entries(registry ?? {})) {
    if (manifest.dependencies[name] || manifest.devDependencies[name]) {
      mergeRecords(seed.packages, records);
    }
  }
  files.set(
    'package-lock.json',
    resolveLock(template, manifest, vendors, seed)
  );
}
