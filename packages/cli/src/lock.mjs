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
    /^(?:@frontend-kit\/ui|tailwindcss|@tailwindcss|sonner|playwright|@tanstack\/react-table)(?:\/|$)/,
  ],
};
const forbiddenPackages =
  /(?:^|\/)(?:next-auth|@auth|@toast-ui|@msw\/serve|express)(?:\/|$)/;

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
          vendor =>
            path === vendor || path.startsWith(`${vendor}/node_modules/`)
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
        (/(?:^|\/)(?:dompurify|@a2ui)(?:\/|$)/.test(path) && !a2ui) ||
        forbidden[template].some(pattern =>
          pattern.test(path.split('node_modules/').at(-1))
        )
      ) {
        throw new Error(`독립 앱에서 허용하지 않는 잠금 항목입니다: ${path}`);
      }
    }
    return Buffer.from(json(lock));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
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
    if (manifest.dependencies[name] || manifest.devDependencies[name])
      Object.assign(seed.packages, records);
  }
  files.set(
    'package-lock.json',
    resolveLock(template, manifest, vendors, seed)
  );
}
