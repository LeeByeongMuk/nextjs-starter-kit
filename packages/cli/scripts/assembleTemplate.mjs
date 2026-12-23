import { execFileSync } from 'node:child_process';
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../..'
);
const localPackages = ['ui', 'eslint-config', 'typescript-config'];
const appFiles = [
  'eslint.config.mjs',
  'jest.config.ts',
  'jest.setup.ts',
  'next.config.js',
  'postcss.config.js',
  'tsconfig.json',
  'src/app/Page.spec.tsx',
  'src/app/error.tsx',
  'src/app/layout.tsx',
  'src/app/loading.tsx',
  'src/app/not-found.tsx',
  'src/app/page.tsx',
  'src/shared/api/mocks/testServer.ts',
  'src/shared/api/tanstack-query/client.spec.tsx',
  'src/shared/api/tanstack-query/client.ts',
  'src/shared/lib/api.spec.tsx',
  'src/shared/lib/api.ts',
  'src/shared/lib/testing/toast.ts',
  'src/shared/ui/provider/index.tsx',
  'src/styles/globals.css',
  'src/views/home/index.ts',
  'src/views/home/model/form.ts',
  'src/views/home/model/useProjectNameForm.ts',
  'src/views/home/ui/HomeView.tsx',
  'src/views/home/ui/ProjectNameForm.tsx',
];
const uiFiles = [
  'src/Button.tsx',
  'src/ConfirmDialog.tsx',
  'src/Dialog.tsx',
  'src/Input.tsx',
  'src/LayerSpinner.tsx',
  'src/Spinner.tsx',
  'src/Toaster.tsx',
  'src/ValidationError.tsx',
  'src/index.ts',
  'src/styles.css',
  'src/toast.ts',
];
const configFiles = [
  'base.mjs',
  'react.mjs',
  'next.mjs',
  'fsd.mjs',
  'workspace.mjs',
  'rules/comment-conventions.mjs',
  'rules/fsd-relative-imports.mjs',
  'rules/import-sources.mjs',
  'rules/workspace-imports.mjs',
];
const rules = [
  'architecture/fsd-architecture.md',
  'architecture/data-fetching.md',
  'code-style/code-conventions.md',
  'code-style/form-patterns.md',
  'code-style/styling.md',
  'testing/unit-testing.md',
  'infra/library-decisions.md',
];
const commonOverrides = ['glob', 'minimatch', 'cross-spawn', 'ws', 'parse5'];
const forbiddenPackages =
  /(?:^|\/)(?:next-auth|@auth|@toast-ui|dompurify|@msw\/serve|express)(?:\/|$)/;

function json(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function readFile(root, relativePath) {
  let path = root;
  for (const segment of relativePath.split('/')) {
    path = join(path, segment);
    if (lstatSync(path).isSymbolicLink())
      throw new Error(`템플릿 원본에 symlink가 있습니다: ${relativePath}`);
  }
  if (!lstatSync(path).isFile())
    throw new Error(`템플릿 원본 파일이 아닙니다: ${relativePath}`);
  return readFileSync(path);
}

function readJson(root, path) {
  return JSON.parse(readFile(root, path).toString('utf8'));
}

function standaloneManifest(root) {
  const manifest = readJson(root, 'apps/starter/package.json');
  const kit = readJson(root, 'package.json');
  const dependencies = group =>
    Object.fromEntries(
      Object.entries(group).map(([name, version]) => {
        const local = localPackages.find(
          pkg => name === `@frontend-kit/${pkg}`
        );
        return [name, local ? `file:vendor/${local}` : version];
      })
    );
  return {
    ...manifest,
    name: 'next-app',
    packageManager: kit.packageManager,
    dependencies: dependencies(manifest.dependencies),
    devDependencies: dependencies(manifest.devDependencies),
    overrides: Object.fromEntries(
      Object.entries(kit.overrides).filter(([name]) =>
        commonOverrides.includes(name.split('@')[0])
      )
    ),
    allowScripts: kit.allowScripts,
  };
}

function vendorManifest(root, name) {
  const {
    devDependencies,
    scripts: _scripts,
    ...manifest
  } = readJson(root, `packages/${name}/package.json`);
  if (name !== 'eslint-config') return manifest;

  const consumerTools = new Set([
    ...Object.keys(manifest.peerDependencies),
    'jest',
  ]);
  return {
    ...manifest,
    dependencies: Object.fromEntries(
      Object.entries(devDependencies).filter(
        ([dependency]) => !consumerTools.has(dependency)
      )
    ),
  };
}

function seedLock(root, manifest, vendors) {
  const original = readJson(root, 'package-lock.json');
  const packages = {
    '': {
      name: manifest.name,
      version: manifest.version,
      dependencies: manifest.dependencies,
      devDependencies: manifest.devDependencies,
      engines: manifest.engines,
    },
  };
  for (const [path, info] of Object.entries(original.packages)) {
    if (path.startsWith('node_modules/') && !info.link) packages[path] = info;
    if (path.startsWith('apps/starter/node_modules/'))
      packages[path.slice('apps/starter/'.length)] = info;
  }
  for (const [name, vendor] of Object.entries(vendors)) {
    const from = `packages/${name}`;
    const to = `vendor/${name}`;
    packages[`node_modules/${vendor.name}`] = { resolved: to, link: true };
    const {
      private: _private,
      type: _type,
      exports: _exports,
      ...info
    } = vendor;
    packages[to] = info;
    for (const [path, info] of Object.entries(original.packages)) {
      if (path.startsWith(`${from}/node_modules/`))
        packages[`${to}${path.slice(from.length)}`] = info;
    }
  }
  return {
    name: manifest.name,
    version: manifest.version,
    lockfileVersion: original.lockfileVersion,
    requires: true,
    packages,
  };
}

function generateLock(root, manifest, vendors) {
  const directory = realpathSync(
    mkdtempSync(join(tmpdir(), 'frontend-kit-lock-'))
  );
  try {
    writeFileSync(join(directory, 'package.json'), json(manifest));
    writeFileSync(
      join(directory, 'package-lock.json'),
      json(seedLock(root, manifest, vendors))
    );
    for (const [name, vendor] of Object.entries(vendors)) {
      const path = join(directory, 'vendor', name);
      mkdirSync(path, { recursive: true });
      writeFileSync(join(path, 'package.json'), json(vendor));
    }

    // npm의 resolver가 정확한 잠금 버전과 platform optional dependencies를 지키며 사용하지 않는 항목을 제거한다.
    const npmCli = process.env.npm_execpath;
    if (!npmCli)
      throw new Error(
        'npm run create 또는 npm pack 명령에서 템플릿을 준비해 주세요.'
      );
    execFileSync(
      process.execPath,
      [
        npmCli,
        'install',
        '--prefix',
        directory,
        '--workspaces=false',
        '--package-lock-only',
        '--ignore-scripts',
        '--offline',
        '--cache',
        join(directory, '.npm-cache'),
        '--no-audit',
        '--no-fund',
      ],
      { cwd: directory, stdio: 'pipe' }
    );

    const lock = JSON.parse(
      readFileSync(join(directory, 'package-lock.json'), 'utf8')
    );
    for (const [path, dependency] of Object.entries(lock.packages)) {
      const vendorPaths = Object.keys(vendors).map(name => `vendor/${name}`);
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
        forbiddenPackages.test(path)
      ) {
        throw new Error(`독립 앱에서 허용하지 않는 잠금 항목입니다: ${path}`);
      }
    }
    return Buffer.from(json(lock));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

function standardFiles(files, root) {
  for (const file of ['.nvmrc', '.prettierrc'])
    files.set(file, readFile(root, file));
  for (const file of ['.gitignore', '.prettierignore']) {
    const content = readFile(root, file)
      .toString('utf8')
      .split('\n')
      .filter(
        line =>
          !line.includes('packages/cli/') &&
          !line.includes('multi-agent-setup') &&
          !line.includes('frontend-kit-cli-') &&
          line !== '# monorepo generated outputs'
      )
      .join('\n');
    files.set(file, Buffer.from(content));
  }
  for (const file of ['README.md', 'CLAUDE.md', 'GEMINI.md']) {
    files.set(file, readFile(root, `packages/cli/template-assets/${file}`));
  }
  files.set(
    'AGENTS.md',
    Buffer.concat([
      readFile(root, 'packages/cli/template-assets/AGENTS.md'),
      Buffer.from('\n'),
      readFile(root, 'apps/starter/AGENTS.md'),
    ])
  );
  for (const rule of rules) {
    const path = `.agents/rules/${rule}`;
    const content = readFile(root, path)
      .toString('utf8')
      .replace(
        /<!-- kit-only:start -->[\s\S]*?<!-- kit-only:end -->\r?\n?/g,
        ''
      )
      .replaceAll("'apps/*/", "'")
      .replaceAll("'packages/*/", "'vendor/*/");
    files.set(path, Buffer.from(content));
  }
  const skill = readFile(root, '.agents/skills/fsd-refactor/SKILL.md')
    .toString('utf8')
    .replace(/<!-- kit-only:start -->[\s\S]*?<!-- kit-only:end -->\r?\n?/g, '');
  files.set('.agents/skills/fsd-refactor/SKILL.md', Buffer.from(skill));
}

/** 현재 저장소의 허용된 파일과 잠금 버전에서 독립 앱 템플릿을 준비한다. */
export function assembleTemplate(root = repositoryRoot) {
  const files = new Map();
  for (const file of appFiles)
    files.set(file, readFile(root, `apps/starter/${file}`));
  for (const file of uiFiles)
    files.set(`vendor/ui/${file}`, readFile(root, `packages/ui/${file}`));
  for (const file of configFiles) {
    files.set(
      `vendor/eslint-config/${file}`,
      readFile(root, `packages/eslint-config/${file}`)
    );
  }
  for (const file of ['base.json', 'react.json', 'next.json', 'node.json']) {
    files.set(
      `vendor/typescript-config/${file}`,
      readFile(root, `packages/typescript-config/${file}`)
    );
  }

  const vendors = Object.fromEntries(
    localPackages.map(name => [name, vendorManifest(root, name)])
  );
  for (const [name, manifest] of Object.entries(vendors))
    files.set(`vendor/${name}/package.json`, Buffer.from(json(manifest)));
  const manifest = standaloneManifest(root);
  files.set('package.json', Buffer.from(json(manifest)));
  files.set('package-lock.json', generateLock(root, manifest, vendors));
  standardFiles(files, root);

  return {
    format: 1,
    files: Object.fromEntries(
      [...files].map(([path, content]) => [path, content.toString('base64')])
    ),
  };
}
