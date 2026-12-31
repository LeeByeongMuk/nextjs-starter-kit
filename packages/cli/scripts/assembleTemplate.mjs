import { isUtf8 } from 'node:buffer';
import { lstatSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { templates, templateSegments } from '../src/createProject.mjs';
import { resolveLock, validateRecords } from '../src/lock.mjs';
import { viewFiles } from '../src/variants/a2ui.mjs';
import { mcpPackages, mcpScripts } from '../src/variants/mcp.mjs';
import { noticeFiles } from '../src/variants/notices.mjs';
import { surfaces } from '../src/variants/surfaces.mjs';
import { detachBoard } from './boardTemplate.mjs';

const repositoryRoot = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../..'
);
const nextFiles = [
  'eslint.config.mjs',
  'jest.config.ts',
  'jest.setup.ts',
  'next.config.js',
  'postcss.config.js',
  'tsconfig.json',
  ...noticeFiles.next,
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
const mobileFiles = [
  'PRODUCT.md',
  'eslint.config.mjs',
  'app.json',
  'jest.config.mjs',
  'jest.setup.ts',
  'tsconfig.json',
  ...noticeFiles.mobile,
  'src/app/_layout.tsx',
  'src/app/+not-found.tsx',
  'src/app/index.tsx',
  'src/app/preview.tsx',
  'src/features/project-preview/index.ts',
  'src/features/project-preview/model/ProjectProvider.tsx',
  'src/features/project-preview/model/form.ts',
  'src/features/project-preview/model/useProjectForm.ts',
  'src/features/project-preview/ui/ProjectForm.tsx',
  'src/shared/assets/icon.png',
  'src/shared/ui/Loading.tsx',
  'src/shared/ui/Notice.tsx',
  'src/shared/ui/Screen.tsx',
  'src/views/home/index.ts',
  'src/views/home/ui/HomeView.tsx',
  'src/views/preview/index.ts',
  'src/views/preview/ui/PreviewView.tsx',
  'tests/controls.spec.tsx',
  'tests/routes.spec.tsx',
];
const coreFiles = ['src/index.ts', 'src/notices.ts'];
const tokenFiles = ['src/index.ts'];
const nativeUiFiles = [
  'src/Button.tsx',
  'src/Checkbox.tsx',
  'src/ConfirmDialog.tsx',
  'src/Input.tsx',
  'src/Skeleton.tsx',
  'src/Spinner.tsx',
  'src/Toast.tsx',
  'src/index.ts',
  'src/usePalette.ts',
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
  'fsd.mjs',
  'workspace.mjs',
  'rules/comment-conventions.mjs',
  'rules/fsd-relative-imports.mjs',
  'rules/import-sources.mjs',
  'rules/workspace-imports.mjs',
];
const webVendors = {
  ui: uiFiles,
  tokens: [...tokenFiles, 'src/styles.css'],
  'eslint-config': [...configFiles, 'react.mjs'],
  'typescript-config': ['base.json', 'react.json'],
};
const targets = {
  next: {
    app: 'apps/starter',
    files: nextFiles,
    vendors: {
      ...webVendors,
      core: coreFiles,
      'eslint-config': [...webVendors['eslint-config'], 'next.mjs'],
      'typescript-config': [
        ...webVendors['typescript-config'],
        'next.json',
        'node.json',
      ],
    },
  },
  admin: {
    app: 'apps/admin',
    files: adminFiles,
    vendors: { ...webVendors, core: [...coreFiles, 'src/board.ts'] },
  },
  mobile: {
    app: 'apps/mobile',
    files: mobileFiles,
    vendors: {
      core: coreFiles,
      tokens: tokenFiles,
      'ui-native': nativeUiFiles,
      'eslint-config': [...configFiles, 'native.mjs'],
      'typescript-config': ['base.json', 'native.json'],
    },
  },
};
const webRules = [
  'architecture/fsd-architecture.md',
  'architecture/data-fetching.md',
  'code-style/code-conventions.md',
  'code-style/form-patterns.md',
  'code-style/styling.md',
  'testing/unit-testing.md',
  'infra/library-decisions.md',
];
const mobileRules = [
  'architecture/fsd-architecture.md',
  'architecture/mobile.md',
  'code-style/code-conventions.md',
  'testing/unit-testing.md',
];
const commonOverrides = ['glob', 'minimatch', 'cross-spawn', 'ws', 'parse5'];
function json(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/** 허용 목록의 이미지 바이트는 보존하고 텍스트의 줄바꿈은 LF로 통일한다. */
export function readTemplateFile(root, relativePath) {
  let path = root;
  if (lstatSync(path).isSymbolicLink())
    throw new Error(`템플릿 원본에 symlink가 있습니다: ${relativePath}`);
  for (const segment of templateSegments(relativePath)) {
    path = join(path, segment);
    if (lstatSync(path).isSymbolicLink())
      throw new Error(`템플릿 원본에 symlink가 있습니다: ${relativePath}`);
  }
  if (!lstatSync(path).isFile())
    throw new Error(`템플릿 원본 파일이 아닙니다: ${relativePath}`);
  const contents = readFileSync(path);
  if (relativePath.endsWith('.png')) return contents;
  if (!isUtf8(contents) || contents.includes(0))
    throw new Error(`템플릿의 UTF-8 텍스트 파일이 아닙니다: ${relativePath}`);
  return Buffer.from(contents.toString('utf8').replace(/\r\n?/g, '\n'));
}

function readJson(root, path) {
  return JSON.parse(readTemplateFile(root, path).toString('utf8'));
}

function standaloneManifest(root, template) {
  const { app, vendors } = targets[template];
  const manifest = readJson(root, `${app}/package.json`);
  const kit = readJson(root, 'package.json');
  delete kit.allowScripts['@openuidev/lang-core'];
  if (template === 'admin') {
    for (const name of mcpPackages) delete manifest.devDependencies[name];
    for (const [name, script] of Object.entries(mcpScripts)) {
      if (manifest.scripts[name] !== script)
        throw new Error(`MCP 실행 명령을 확인하세요. ${name}`);
      delete manifest.scripts[name];
    }
    for (const name of ['prettier', 'prettier:fix']) {
      manifest.scripts[name] = manifest.scripts[name].replace(
        ' e2e mcp ',
        ' e2e '
      );
    }
    manifest.scripts.test = 'node --experimental-vm-modules scripts/jest.mjs';
  }
  const dependencies = group =>
    Object.fromEntries(
      Object.entries(group).map(([name, version]) => {
        if (!name.startsWith('@frontend-kit/')) return [name, version];
        const local = name.slice('@frontend-kit/'.length);
        if (!Object.hasOwn(vendors, local))
          throw new Error(`독립 앱에서 허용하지 않는 패키지입니다: ${name}`);
        return [name, `file:vendor/${local}`];
      })
    );
  // UI 패키지의 전이 의존성도 npm이 로컬 패키지로 해석하도록 루트에 연결한다.
  const runtime = dependencies(manifest.dependencies);
  runtime['@frontend-kit/tokens'] = 'file:vendor/tokens';
  return {
    ...manifest,
    name: `${template}-app`,
    packageManager: kit.packageManager,
    dependencies: runtime,
    devDependencies: dependencies(manifest.devDependencies),
    overrides: Object.fromEntries(
      Object.entries(kit.overrides).filter(([name]) =>
        commonOverrides.includes(name.split('@')[0])
      )
    ),
    allowScripts: kit.allowScripts,
  };
}

function vendorManifest(root, name, files) {
  const {
    devDependencies,
    scripts: _scripts,
    ...manifest
  } = readJson(root, `packages/${name}/package.json`);
  manifest.exports = Object.fromEntries(
    Object.entries(manifest.exports).filter(([, path]) =>
      files.includes(path.slice(2))
    )
  );
  // 독립 앱에서는 UI도 앱이 설치한 React 한 벌만 사용한다.
  for (const peer of Object.keys(manifest.peerDependencies ?? {})) {
    delete manifest.dependencies?.[peer];
  }
  if (name !== 'eslint-config') return manifest;

  const consumerTools = new Set([
    ...Object.keys(manifest.peerDependencies),
    'jest',
  ]);
  if (!files.includes('next.mjs')) {
    consumerTools.add('eslint-config-next');
    consumerTools.add('@tanstack/eslint-plugin-query');
  }
  if (!files.includes('react.mjs')) consumerTools.add('eslint-plugin-jsx-a11y');
  return {
    ...manifest,
    dependencies: Object.fromEntries(
      Object.entries(devDependencies).filter(
        ([dependency]) => !consumerTools.has(dependency)
      )
    ),
  };
}

/** npm이 독립 앱 잠금을 계산할 때 사용할 앱별 버전과 로컬 링크를 준비한다. */
export function seedLock(root, manifest, vendors, app) {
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
    // 앱 전용 버전은 잠금 항목의 정렬과 관계없이 루트의 호이스팅된 버전보다 우선한다.
    if (path.startsWith('node_modules/') && !info.link) packages[path] ??= info;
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
    const modules = `${from}/node_modules/`;
    for (const [path, info] of Object.entries(original.packages)) {
      if (!path.startsWith(modules)) continue;
      // 모노레포에서만 필요한 웹 UI의 React 사본은 독립 앱의 잠금에서 제외한다.
      const dependency = path.slice(modules.length).split('/node_modules/')[0];
      if (Object.hasOwn(vendor.peerDependencies ?? {}, dependency)) continue;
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

function readGuide(root, path) {
  const content = readTemplateFile(root, path)
    .toString('utf8')
    .replace(/<!-- kit-only:start -->[\s\S]*?<!-- kit-only:end -->\n?/g, '')
    .replaceAll("'apps/*/", "'")
    .replaceAll("'apps/mobile/**'", "'*'")
    .replaceAll("'packages/ui-native/", "'vendor/ui-native/")
    .replaceAll("'packages/*/", "'vendor/*/");
  return Buffer.from(content);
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
            template !== 'next' &&
            /^(# next\.js|\.next\/?|next-env\.d\.ts|next\.config\.js)$/.test(
              line
            )
          ) &&
          !(
            template !== 'mobile' &&
            /^(# Expo|\.expo\/?|expo-env\.d\.ts|\/apps\/mobile\/(android|ios)\/)$/.test(
              line
            )
          ) &&
          !line.includes('packages/cli/') &&
          !line.includes('multi-agent-setup') &&
          !line.includes('frontend-kit-cli-') &&
          !line.includes('create-frontend-kit-preview-') &&
          line !== '# monorepo generated outputs'
      )
      .map(line => line.replace(/^\/apps\/mobile\//, '/'))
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
    template === 'next'
      ? 'packages/cli/template-assets'
      : `packages/cli/template-assets/${template}`;
  files.set('README.md', readTemplateFile(root, `${assets}/README.md`));
  const guide = readGuide(
    root,
    template === 'mobile' ? 'apps/mobile/AGENTS.md' : `${assets}/AGENTS.md`
  );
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
  for (const rule of template === 'mobile' ? mobileRules : webRules) {
    const path = `.agents/rules/${rule}`;
    const shared =
      template === 'next' ||
      (template === 'admin' && rule === 'code-style/styling.md') ||
      (template === 'mobile' && rule === 'architecture/mobile.md');
    files.set(path, readGuide(root, shared ? path : `${assets}/rules/${rule}`));
  }
  if (template !== 'next') return;
  const skill = '.agents/skills/fsd-refactor/SKILL.md';
  files.set(skill, readGuide(root, skill));
}

const web = {
  a2ui: [
    'A2uiView.module.css',
    'bindings.json',
    'catalog.module.css',
    'zod.cjs',
  ],
  extended: [
    'antd/Button.tsx',
    'antd/Dialog.spec.tsx',
    'antd/Dialog.tsx',
    'antd/Input.tsx',
    'antd/styling.md',
    'antd/usage.md',
    'base/Dialog.tsx',
    'base/styling.md',
    'base/usage.md',
  ],
  webui: [
    'Controls.spec.tsx',
    'mui/Button.tsx',
    'mui/Dialog.tsx',
    'mui/Input.tsx',
    'mui/MaterialProvider.tsx',
    'mui/guide.md',
    'shadcn/Button.tsx',
    'shadcn/Dialog.tsx',
    'shadcn/Input.tsx',
    'shadcn/LICENSE.md',
    'shadcn/guide.md',
  ],

  styles: [
    'admin/AdminNavigation.module.css',
    'admin/DataList.module.css',
    'admin/DeletePostButton.module.css',
    'admin/ListSearchForm.module.css',
    'admin/LogoutButton.module.css',
    'admin/MarkdownEditor.module.css',
    'admin/MarkdownPreview.module.css',
    'admin/MemberDialog.module.css',
    'admin/MemberForm.module.css',
    'admin/MembersView.module.css',
    'admin/PageControls.module.css',
    'admin/PostEditorView.module.css',
    'admin/PostForm.module.css',
    'admin/PostsView.module.css',
    'admin/ResetSamples.module.css',
    'admin/SessionGate.module.css',
    'admin/SignInForm.module.css',
    'admin/bindings.json',
    'admin/globals.css',
    'admin/index.module.css',
    'admin/jest.styles.js',
    'admin/routes.module.css',
    'next/HomeView.module.css',
    'next/ProjectNameForm.module.css',
    'next/bindings.json',
    'next/error.module.css',
    'next/globals.css',
    'next/layout.module.css',
    'next/not-found.module.css',
    'styling.md',
    'ui/Button.module.css',
    'ui/ConfirmDialog.module.css',
    'ui/Dialog.module.css',
    'ui/Input.module.css',
    'ui/LayerSpinner.module.css',
    'ui/Spinner.module.css',
    'ui/Toaster.module.css',
    'ui/ValidationError.module.css',
    'ui/base.css',
    'ui/bindings.json',
  ],
};

const variantAssets = {
  next: {
    ...web,
    styles: [
      ...web.styles,
      'notices/Notices.module.css',
      'notices/bindings.json',
    ],
  },
  admin: web,
  mobile: {
    native: [
      'nativewind/babel.config.js',
      'nativewind/global.css',
      'nativewind/metro.config.js',
      'nativewind/tailwind.config.js',
      'paper/Input.tsx',
      'reusables/Button.tsx',
      'reusables/Input.tsx',
      'reusables/LICENSE',
      'uniwind/global.css',
      'uniwind/metro.config.js',
    ],
    fastlane: [
      'Appfile',
      'Fastfile',
      'Gemfile',
      'Gemfile.lock',
      'android.env.example',
      'android.md',
      'android.rb',
      'ios.env.example',
      'ios.md',
      'ios.rb',
      'setup.md',
    ],
    delivery: [
      'ExportOptions.plist',
      'android.md',
      'android.mjs',
      'check-native.mjs',
      'delivery.mjs',
      'eas-android.md',
      'eas-cloud.md',
      'eas-ios.md',
      'eas-local.md',
      'eas.md',
      'eas.mjs',
      'release.gradle',
      'xcode.md',
      'xcode.mjs',
    ],
  },
};

// 설치된 node_modules 없이도 npm이 선택한 패키지만 다시 잠글 수 있게 한다.
function selectionRegistry(root, template, base) {
  const result = {};
  if (template === 'mobile') {
    const registry = readJson(
      root,
      'packages/cli/template-assets/variants/native-registry.json'
    );
    for (const name of ['nativewind', 'uniwind', 'react-native-paper']) {
      validateRecords(registry[name]);
    }
    Object.assign(result, registry);
  }
  const { packages } = readJson(root, 'package-lock.json');
  const dependencies =
    template === 'mobile'
      ? []
      : [
          'sass',
          '@radix-ui/react-slot',
          '@radix-ui/react-dialog',
          '@mui/material',
          '@emotion/react',
          '@emotion/styled',
          'antd',
          '@ant-design/cssinjs',
          '@base-ui/react',
          '@a2ui/react',
          '@a2ui/web_core',
        ];
  if (template === 'next')
    dependencies.push(
      '@mui/material-nextjs',
      '@emotion/cache',
      '@ant-design/nextjs-registry'
    );
  for (const item of Object.values(surfaces(template))) {
    dependencies.push(...(item.packages ?? []), ...(item.dev ?? []));
  }
  for (const name of dependencies) {
    const records = {};
    function visit(path) {
      if (base[path] || records[path]) return;
      const info = packages[path];
      if (
        !info ||
        info.link ||
        !info.resolved?.startsWith('https://registry.npmjs.org/')
      )
        throw new Error(`선택 의존성 잠금을 확인하세요: ${path}`);
      records[path] = info;
      for (const dependency of Object.keys({
        ...info.dependencies,
        ...info.optionalDependencies,
        ...info.peerDependencies,
      })) {
        let parent = path;
        const suffix = `node_modules/${dependency}`;
        while (parent && !packages[`${parent}/${suffix}`]) {
          parent = parent.slice(
            0,
            Math.max(0, parent.lastIndexOf('/node_modules/'))
          );
        }
        const child = parent ? `${parent}/${suffix}` : suffix;
        if (
          packages[child] &&
          !info.peerDependenciesMeta?.[dependency]?.optional
        )
          visit(child);
      }
    }
    visit(`node_modules/${name}`);
    result[name] = records;
  }
  return result;
}

function selectionAssets(template, root) {
  const assets = {};
  for (const [key, item] of Object.entries(surfaces(template))) {
    for (const path of item.files) {
      let source = `${targets[template].app}/${path}`;
      if (path === 'vendor/core/src/board.ts')
        source = 'packages/core/src/board.ts';
      if (key === 'assistant' || key === 'openui')
        source =
          'apps/playground/' + path.replace('src/app/', 'src/app/(domain)/');
      assets[item.prefix + path] = readTemplateFile(root, source).toString(
        'base64'
      );
    }
    if (item.modules?.length) {
      const names = [
        'bindings.json',
        ...item.modules.map(entry => entry.split('/').at(-1) + '.module.css'),
      ];
      for (const name of names) {
        const path = `styles/${key}/${name}`;
        assets[path] = readTemplateFile(
          root,
          'packages/cli/template-assets/variants/' + path
        ).toString('base64');
      }
    }
  }
  if (template !== 'mobile') {
    for (const path of viewFiles) {
      assets[`a2ui/views/${path}`] = readTemplateFile(
        root,
        `apps/playground/src/views/a2ui/${path}`
      ).toString('base64');
    }
  }
  for (const [folder, paths] of Object.entries(variantAssets[template] ?? {})) {
    for (const path of paths) {
      const key = folder + '/' + path;
      assets[key] = readTemplateFile(
        root,
        'packages/cli/template-assets/variants/' + key
      ).toString('base64');
    }
  }
  return assets;
}

/** 현재 저장소의 허용된 파일과 잠금 버전에서 독립 앱 템플릿을 준비한다. */
export function assembleBase(template, root = repositoryRoot) {
  if (!Object.hasOwn(targets, template))
    throw new Error(`지원하지 않는 템플릿입니다: ${template}`);
  const target = targets[template];
  const files = new Map();
  for (const file of target.files)
    files.set(file, readTemplateFile(root, `${target.app}/${file}`));
  if (template === 'admin')
    files.set('scripts/jest.mjs', readTemplateFile(root, 'scripts/jest.mjs'));
  const vendors = {};
  for (const [name, sources] of Object.entries(target.vendors)) {
    for (const file of sources)
      files.set(
        `vendor/${name}/${file}`,
        readTemplateFile(root, `packages/${name}/${file}`)
      );
    vendors[name] = vendorManifest(root, name, sources);
    files.set(`vendor/${name}/package.json`, Buffer.from(json(vendors[name])));
  }
  const manifest = standaloneManifest(root, template);
  detachBoard(template, files, manifest);
  files.set('package.json', Buffer.from(json(manifest)));
  const seed = seedLock(root, manifest, vendors, target.app);
  // Next와 Vite의 선택 peer를 기본 프로젝트에 끌어오지 않는다.
  delete seed.packages['node_modules/sass'];
  const lock = resolveLock(template, manifest, vendors, seed);
  files.set('package-lock.json', lock);
  standardFiles(files, root, template);

  return { files, packages: JSON.parse(lock).packages };
}

export function assembleTemplate(template = 'next', root = repositoryRoot) {
  const { files, packages } = assembleBase(template, root);
  return {
    format: 1,
    registry: selectionRegistry(root, template, packages),
    assets: selectionAssets(template, root),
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
