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

import { templates } from '../src/createProject.mjs';

const repositoryRoot = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../..'
);
const localPackages = ['ui', 'eslint-config', 'typescript-config'];
const nextFiles = [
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
const adminFiles = [
  'eslint.config.mjs',
  'index.html',
  'jest.config.mjs',
  'jest.setup.ts',
  'playwright.config.ts',
  'postcss.config.js',
  'src/app/api/collections.ts',
  'src/app/api/http.ts',
  'src/app/api/index.spec.tsx',
  'src/app/api/index.ts',
  'src/app/api/session.ts',
  'src/app/api/types.ts',
  'src/app/main.tsx',
  'src/app/routes.spec.tsx',
  'src/app/routes.tsx',
  'src/app/session.spec.tsx',
  'src/entities/member/api/members.ts',
  'src/entities/member/index.ts',
  'src/entities/member/model/member.ts',
  'src/entities/member/model/samples.ts',
  'src/entities/post/api/posts.ts',
  'src/entities/post/config/posts.ts',
  'src/entities/post/index.ts',
  'src/entities/post/model/draft.ts',
  'src/entities/post/model/form.ts',
  'src/entities/post/model/posts.ts',
  'src/features/member-edit/index.ts',
  'src/features/member-edit/model/form.ts',
  'src/features/member-edit/model/useMemberForm.ts',
  'src/features/member-edit/ui/MemberDialog.tsx',
  'src/features/member-edit/ui/MemberForm.tsx',
  'src/features/post-delete/index.ts',
  'src/features/post-delete/ui/DeletePostButton.tsx',
  'src/features/post-edit/index.ts',
  'src/features/post-edit/model/usePostForm.ts',
  'src/features/post-edit/ui/PostEditorForm.tsx',
  'src/features/post-edit/ui/PostForm.tsx',
  'src/features/session-access/api/types.ts',
  'src/features/session-access/index.ts',
  'src/features/session-access/model/form.ts',
  'src/features/session-access/model/useSession.ts',
  'src/features/session-access/model/useSignInForm.ts',
  'src/features/session-access/ui/LogoutButton.tsx',
  'src/features/session-access/ui/SessionGate.tsx',
  'src/features/session-access/ui/SignInForm.tsx',
  'src/shared/api/admin.spec.tsx',
  'src/shared/api/admin.ts',
  'src/shared/api/resource.ts',
  'src/shared/api/useRequest.ts',
  'src/shared/config/pagination.ts',
  'src/shared/lib/collection.spec.tsx',
  'src/shared/lib/collection.ts',
  'src/shared/lib/useCollection.ts',
  'src/shared/lib/useSingleSubmit.ts',
  'src/shared/ui/data-list/index.ts',
  'src/shared/ui/data-list/model/form.ts',
  'src/shared/ui/data-list/model/types.ts',
  'src/shared/ui/data-list/model/useListRows.ts',
  'src/shared/ui/data-list/model/useListSearchForm.ts',
  'src/shared/ui/data-list/model/useServerRows.ts',
  'src/shared/ui/data-list/ui/DataList.spec.tsx',
  'src/shared/ui/data-list/ui/DataList.tsx',
  'src/shared/ui/data-list/ui/ListSearchForm.tsx',
  'src/shared/ui/data-list/ui/PageControls.tsx',
  'src/shared/ui/markdown-editor/MarkdownEditor.spec.tsx',
  'src/shared/ui/markdown-editor/MarkdownEditor.tsx',
  'src/shared/ui/markdown-editor/MarkdownPreview.tsx',
  'src/shared/ui/markdown-editor/formatSelection.ts',
  'src/shared/ui/markdown-editor/index.ts',
  'src/shared/ui/record-loader/index.tsx',
  'src/styles/globals.css',
  'src/views/members/index.ts',
  'src/views/members/ui/MembersView.spec.tsx',
  'src/views/members/ui/MembersView.tsx',
  'src/views/post-editor/index.ts',
  'src/views/post-editor/ui/PostEditorView.spec.tsx',
  'src/views/post-editor/ui/PostEditorView.tsx',
  'src/views/posts/index.ts',
  'src/views/posts/ui/PostsView.spec.tsx',
  'src/views/posts/ui/PostsView.tsx',
  'src/widgets/admin-navigation/index.ts',
  'src/widgets/admin-navigation/ui/AdminNavigation.tsx',
  'src/widgets/admin-navigation/ui/ResetSamples.tsx',
  'tsconfig.json',
  'vite.config.ts',
  'e2e/admin.e2e.ts',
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
  'fsd.mjs',
  'workspace.mjs',
  'rules/comment-conventions.mjs',
  'rules/fsd-relative-imports.mjs',
  'rules/import-sources.mjs',
  'rules/workspace-imports.mjs',
];
const targets = {
  next: {
    app: 'apps/starter',
    files: nextFiles,
    eslint: [...configFiles, 'next.mjs'],
    typescript: ['base.json', 'react.json', 'next.json', 'node.json'],
    forbidden:
      /^(?:vite|@vitejs|react-router|react-router-dom|@react-router)(?:\/|$)/,
  },
  admin: {
    app: 'apps/admin',
    files: adminFiles,
    eslint: configFiles,
    typescript: ['base.json', 'react.json'],
    forbidden:
      /^(?:next|@next|eslint-config-next|@tanstack\/(?:eslint-plugin-query|react-query|react-query-devtools|query-core)|msw|@msw)(?:\/|$)/,
  },
};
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

/** 텍스트 허용 목록의 파일은 체크아웃 환경에 관계없이 LF로 조립한다. */
export function readTemplateFile(root, relativePath) {
  let path = root;
  for (const segment of relativePath.split('/')) {
    path = join(path, segment);
    if (lstatSync(path).isSymbolicLink())
      throw new Error(`템플릿 원본에 symlink가 있습니다: ${relativePath}`);
  }
  if (!lstatSync(path).isFile())
    throw new Error(`템플릿 원본 파일이 아닙니다: ${relativePath}`);
  return Buffer.from(readFileSync(path, 'utf8').replace(/\r\n?/g, '\n'));
}

function readJson(root, path) {
  return JSON.parse(readTemplateFile(root, path).toString('utf8'));
}

function standaloneManifest(root, template) {
  const manifest = readJson(root, `${targets[template].app}/package.json`);
  const kit = readJson(root, 'package.json');
  if (template === 'admin') {
    manifest.scripts.test = 'node --experimental-vm-modules scripts/jest.mjs';
  }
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
    name: `${template}-app`,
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

function vendorManifest(root, name, target) {
  const {
    devDependencies,
    scripts: _scripts,
    ...manifest
  } = readJson(root, `packages/${name}/package.json`);
  if (name === 'ui') return manifest;
  const files = name === 'eslint-config' ? target.eslint : target.typescript;
  manifest.exports = Object.fromEntries(
    Object.entries(manifest.exports).filter(([, path]) =>
      files.includes(path.slice(2))
    )
  );
  if (name !== 'eslint-config') return manifest;

  const consumerTools = new Set([
    ...Object.keys(manifest.peerDependencies),
    'jest',
  ]);
  if (!files.includes('next.mjs')) {
    consumerTools.add('eslint-config-next');
    consumerTools.add('@tanstack/eslint-plugin-query');
  }
  return {
    ...manifest,
    dependencies: Object.fromEntries(
      Object.entries(devDependencies).filter(
        ([dependency]) => !consumerTools.has(dependency)
      )
    ),
  };
}

function seedLock(root, manifest, vendors, app) {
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
    if (path.startsWith(`${app}/node_modules/`))
      packages[path.slice(app.length + 1)] = info;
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

function generateLock(root, manifest, vendors, target) {
  const directory = realpathSync(
    mkdtempSync(join(tmpdir(), 'frontend-kit-lock-'))
  );
  try {
    writeFileSync(join(directory, 'package.json'), json(manifest));
    writeFileSync(
      join(directory, 'package-lock.json'),
      json(seedLock(root, manifest, vendors, target.app))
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
        target.forbidden.test(path.split('node_modules/').at(-1))
      ) {
        throw new Error(`독립 앱에서 허용하지 않는 잠금 항목입니다: ${path}`);
      }
    }
    return Buffer.from(json(lock));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

function standardFiles(files, root, template) {
  for (const file of ['.nvmrc', '.prettierrc'])
    files.set(file, readTemplateFile(root, file));
  for (const file of ['.gitignore', '.prettierignore']) {
    const content = readTemplateFile(root, file)
      .toString('utf8')
      .split('\n')
      .filter(
        line =>
          !(
            template === 'admin' &&
            /^(# next\.js|\.next\/?|next-env\.d\.ts|next\.config\.js)$/.test(
              line
            )
          ) &&
          !line.includes('packages/cli/') &&
          !line.includes('multi-agent-setup') &&
          !line.includes('frontend-kit-cli-') &&
          line !== '# monorepo generated outputs'
      )
      .join('\n');
    files.set(file, Buffer.from(content));
  }
  for (const file of ['CLAUDE.md', 'GEMINI.md']) {
    files.set(
      file,
      readTemplateFile(root, `packages/cli/template-assets/${file}`)
    );
  }
  const assets =
    template === 'admin'
      ? 'packages/cli/template-assets/admin'
      : 'packages/cli/template-assets';
  files.set('README.md', readTemplateFile(root, `${assets}/README.md`));
  const guide = readTemplateFile(root, `${assets}/AGENTS.md`);
  files.set(
    'AGENTS.md',
    template === 'next'
      ? Buffer.concat([
          guide,
          Buffer.from('\n'),
          readTemplateFile(root, 'apps/starter/AGENTS.md'),
        ])
      : guide
  );
  for (const rule of rules) {
    const path = `.agents/rules/${rule}`;
    const source =
      template === 'admin' && rule !== 'code-style/styling.md'
        ? `${assets}/rules/${rule}`
        : path;
    const content = readTemplateFile(root, source)
      .toString('utf8')
      .replace(
        /<!-- kit-only:start -->[\s\S]*?<!-- kit-only:end -->\r?\n?/g,
        ''
      )
      .replaceAll("'apps/*/", "'")
      .replaceAll("'packages/*/", "'vendor/*/");
    files.set(path, Buffer.from(content));
  }
  if (template !== 'next') return;
  const skill = readTemplateFile(root, '.agents/skills/fsd-refactor/SKILL.md')
    .toString('utf8')
    .replace(/<!-- kit-only:start -->[\s\S]*?<!-- kit-only:end -->\r?\n?/g, '');
  files.set('.agents/skills/fsd-refactor/SKILL.md', Buffer.from(skill));
}

/** 현재 저장소의 허용된 파일과 잠금 버전에서 독립 앱 템플릿을 준비한다. */
export function assembleTemplate(template = 'next', root = repositoryRoot) {
  if (!Object.hasOwn(targets, template))
    throw new Error(`지원하지 않는 템플릿입니다: ${template}`);
  const target = targets[template];
  const files = new Map();
  for (const file of target.files)
    files.set(file, readTemplateFile(root, `${target.app}/${file}`));
  if (template === 'admin')
    files.set('scripts/jest.mjs', readTemplateFile(root, 'scripts/jest.mjs'));
  for (const file of uiFiles)
    files.set(
      `vendor/ui/${file}`,
      readTemplateFile(root, `packages/ui/${file}`)
    );
  for (const file of target.eslint) {
    files.set(
      `vendor/eslint-config/${file}`,
      readTemplateFile(root, `packages/eslint-config/${file}`)
    );
  }
  for (const file of target.typescript) {
    files.set(
      `vendor/typescript-config/${file}`,
      readTemplateFile(root, `packages/typescript-config/${file}`)
    );
  }

  const vendors = Object.fromEntries(
    localPackages.map(name => [name, vendorManifest(root, name, target)])
  );
  for (const [name, manifest] of Object.entries(vendors))
    files.set(`vendor/${name}/package.json`, Buffer.from(json(manifest)));
  const manifest = standaloneManifest(root, template);
  files.set('package.json', Buffer.from(json(manifest)));
  files.set('package-lock.json', generateLock(root, manifest, vendors, target));
  standardFiles(files, root, template);

  return {
    format: 1,
    files: Object.fromEntries(
      [...files].map(([path, content]) => [path, content.toString('base64')])
    ),
  };
}

/** 패키지 하나에 템플릿별로 독립된 소스와 잠금 파일을 담는다. */
export function assembleBundle() {
  return {
    format: 2,
    templates: Object.fromEntries(
      templates.map(template => [template, assembleTemplate(template)])
    ),
  };
}
