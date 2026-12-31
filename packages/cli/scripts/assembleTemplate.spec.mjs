import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix } from 'node:path';

import { createProject, parseCreateArgs } from '../src/createProject.mjs';
import {
  assembleBundle,
  assembleTemplate,
  readTemplateFile,
  seedLock,
} from './assembleTemplate.mjs';
import { cleanTemplate, writeTemplate } from './templateFile.mjs';

const projects = [
  ['next', 'starter', ['core', 'tokens', 'ui']],
  ['admin', 'admin', ['core', 'tokens', 'ui']],
  ['mobile', 'mobile', ['core', 'tokens', 'ui-native']],
];
let bundle;
beforeAll(() => {
  bundle = assembleBundle();
}, 30000);

describe.each(projects)('%s 독립 앱', (name, app, runtime) => {
  const vendors = [...runtime, 'eslint-config', 'typescript-config'];
  let template;
  const readJson = path =>
    JSON.parse(Buffer.from(template.files[path], 'base64').toString('utf8'));

  beforeAll(() => {
    template = bundle.templates[name];
  });

  test('템플릿에 필요한 소스·테스트·공개 UI·공통 규칙을 포함한다', () => {
    const paths = Object.keys(template.files);
    const guide = Buffer.from(template.files['AGENTS.md'], 'base64').toString();
    expect(guide).toContain('.agents/rules/');
    if (name === 'next') {
      expect(guide).toContain('<!-- BEGIN:nextjs-agent-rules -->');
      expect(guide).toContain('<!-- BEGIN:nextjs-agent-upgrade -->');
      expect(paths).toEqual(
        expect.arrayContaining([
          'src/app/page.tsx',
          'src/app/Page.spec.tsx',
          'vendor/typescript-config/next.json',
          '.agents/skills/fsd-refactor/SKILL.md',
        ])
      );
      expect(paths).not.toContain('vite.config.ts');
    } else if (name === 'admin') {
      expect(guide).toContain('관리자');
      expect(paths).toEqual(
        expect.arrayContaining([
          'index.html',
          'vite.config.ts',
          'playwright.config.ts',
          'e2e/admin.e2e.ts',
          'src/app/api/index.ts',
          'src/app/api/index.spec.tsx',
          'src/features/session-access/index.ts',
          'src/shared/api/resource.ts',
          'src/shared/ui/data-list/model/useServerRows.ts',
          'scripts/jest.mjs',
          'src/app/main.tsx',
          'src/app/routes.spec.tsx',
          'src/views/members/ui/MembersView.spec.tsx',
          'src/views/posts/ui/PostsView.tsx',
          'src/shared/ui/markdown-editor/MarkdownEditor.tsx',
          'src/shared/ui/data-list/index.ts',
          'vendor/eslint-config/react.mjs',
          'vendor/typescript-config/react.json',
        ])
      );
      expect(
        paths.some(path => /(?:^|\/)next\.|tanstack-query|\/mocks\//.test(path))
      ).toBe(false);
    } else {
      expect(guide).toContain('Expo');
      expect(paths).toEqual(
        expect.arrayContaining([
          'app.json',
          'src/shared/assets/icon.png',
          'src/app/_layout.tsx',
          'src/app/+not-found.tsx',
          'src/app/index.tsx',
          'src/app/preview.tsx',
          'src/features/project-preview/index.ts',
          'src/views/preview/ui/PreviewView.tsx',
          'tests/controls.spec.tsx',
          'tests/routes.spec.tsx',
          'vendor/eslint-config/native.mjs',
          'vendor/typescript-config/native.json',
          '.agents/rules/architecture/mobile.md',
        ])
      );
      expect(
        paths.some(path =>
          /(?:^|\/)(?:next\.|vite\.|playwright\.|react\.mjs)|\.css$|vendor\/ui\//.test(
            path
          )
        )
      ).toBe(false);
      const icon = Buffer.from(
        template.files['src/shared/assets/icon.png'],
        'base64'
      );
      expect(
        icon.equals(
          readFileSync('../../apps/mobile/src/shared/assets/icon.png')
        )
      ).toBe(true);
      expect(icon.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    }
    expect(paths).toEqual(
      expect.arrayContaining([
        ...runtime.map(pkg => `vendor/${pkg}/src/index.ts`),
        'vendor/eslint-config/fsd.mjs',
        '.agents/rules/architecture/fsd-architecture.md',
        '.gitignore',
        '.nvmrc',
      ])
    );
    expect(
      paths.some(path =>
        /(^|\/)(?:\.env[^/]*|credentials\.json|\.npmrc|node_modules|build|\.expo|expo-env\.d\.ts|ios|android|\.git|auth\.md|migration-history\.md)(\/|$)/.test(
          path
        )
      )
    ).toBe(false);
  });

  test('앱과 공유 패키지에 추가한 파일을 템플릿에서 빠뜨리지 않는다', () => {
    const sources = [
      [`apps/${app}/`, ''],
      ...vendors.map(pkg => [`packages/${pkg}/`, `vendor/${pkg}/`]),
    ];
    const omitted = sources.flatMap(([from, to]) =>
      execFileSync(
        'git',
        [
          'ls-files',
          '-z',
          '--full-name',
          '--cached',
          '--others',
          '--exclude-standard',
          `:/${from}`,
        ],
        {
          encoding: 'utf8',
        }
      )
        .split('\0')
        .filter(
          file =>
            file &&
            lstatSync(join('../..', file), { throwIfNoEntry: false }) &&
            !(to + file.slice(from.length) in template.files) &&
            !(
              name === 'admin' &&
              !to &&
              file.slice(from.length).startsWith('mcp/') &&
              file.slice(from.length) in template.assets
            ) &&
            !('live/' + to + file.slice(from.length) in template.assets) &&
            !('board/' + to + file.slice(from.length) in template.assets)
        )
    );

    // 새 파일이 여기에 나타나면 assembleTemplate.mjs의 목록에 넣는다. 키트에서만 쓰는 파일이면 아래에 적는다.
    expect(omitted.sort()).toEqual(
      [
        ...runtime.flatMap(pkg => [
          `packages/${pkg}/eslint.config.mjs`,
          `packages/${pkg}/tsconfig.json`,
        ]),
        ...runtime
          .filter(pkg => ['core', 'tokens'].includes(pkg))
          .flatMap(pkg => [
            `packages/${pkg}/jest.config.mjs`,
            `packages/${pkg}/test/index.spec.ts`,
          ]),
        'packages/core/scripts/notice-contract.mjs',
        'packages/core/test/board.spec.ts',
        'packages/core/test/notices.spec.ts',
        'packages/eslint-config/boundaries.spec.mjs',
        'packages/eslint-config/eslint.config.mjs',
        'packages/eslint-config/jest.config.mjs',
        ...(name !== 'next'
          ? [
              'packages/eslint-config/next.mjs',
              'packages/typescript-config/next.json',
              'packages/typescript-config/node.json',
            ]
          : []),
        ...(name === 'mobile'
          ? [
              'packages/tokens/src/styles.css',
              'packages/eslint-config/react.mjs',
              'packages/typescript-config/react.json',
            ]
          : [
              'packages/eslint-config/native.mjs',
              'packages/typescript-config/native.json',
            ]),
      ].sort()
    );
  });

  test('MCP 도구와 개발 의존성을 기본 앱과 분리한다', () => {
    const manifest = readJson('package.json');
    expect(JSON.stringify(manifest)).not.toMatch(
      /@modelcontextprotocol|\bmcp\b/
    );
    expect(
      Object.keys(template.files).some(path => path.startsWith('mcp/'))
    ).toBe(false);
    expect(Boolean(template.assets['mcp/server.ts'])).toBe(name === 'admin');
  });

  test('실시간 공지의 API와 화면은 선택 자산에만 둔다', () => {
    expect(
      Object.keys(template.files).some(path => path.includes('/live/'))
    ).toBe(false);
    expect(Boolean(template.assets['live/src/app/api/live/route.ts'])).toBe(
      name === 'next'
    );
    if (name === 'next')
      expect(
        Buffer.from(
          template.files['src/views/notices/ui/Notices.tsx'],
          'base64'
        ).toString()
      ).not.toContain('/live');
  });

  test('공지 홈 렌더러를 요청하지 않으면 기본 템플릿에 섞이지 않는다', () => {
    if (name === 'admin') {
      expect(template.files['vendor/core/src/board.ts']).toBeDefined();
      expect(template.files['src/app/api/board.ts']).toBeUndefined();
      expect(
        template.assets['board/src/views/page-builder/index.ts']
      ).toBeDefined();
      expect(JSON.stringify(readJson('package-lock.json'))).not.toMatch(
        /@puckeditor/
      );
      for (const path of [
        'src/app/api/index.ts',
        'src/app/routes.tsx',
        'src/styles/globals.css',
      ]) {
        expect(
          Buffer.from(template.files[path], 'base64').toString()
        ).not.toMatch(/board\/editor|page-builder|@puckeditor/);
      }
      return;
    }
    expect(template.assets['board/vendor/core/src/board.ts']).toBeDefined();
    expect(template.assets['board/src/views/board/index.ts']).toBeDefined();
    const sources = Object.entries(template.files)
      .filter(([path]) => path.startsWith('src/') || path.startsWith('tests/'))
      .map(([, bytes]) => Buffer.from(bytes, 'base64').toString())
      .join('\n');
    expect(sources).not.toMatch(/onBoard|\/board|useBoard|@json-render/);
    expect(JSON.stringify(readJson('package-lock.json'))).not.toMatch(
      /@json-render/
    );
  });

  test('잠금 파일은 허용된 로컬 패키지만 연결하고 외부 의존성을 고정한다', () => {
    const manifest = readJson('package.json');
    const lock = readJson('package-lock.json');
    expect(manifest.workspaces).toBeUndefined();
    const kit = JSON.parse(readFileSync('../../package.json'));
    expect(kit.allowScripts['@openuidev/lang-core']).toBe(false);
    expect(manifest.allowScripts['@openuidev/lang-core']).toBeUndefined();
    expect(lock.packages['node_modules/@openuidev/lang-core']).toBeUndefined();
    expect(lock.packages['node_modules/ws'].version).toBe(
      manifest.overrides.ws
    );
    expect(lock.packages['node_modules/react-dom'].version).toBe(
      lock.packages['node_modules/react'].version
    );
    const paths = Object.keys(lock.packages);
    const workspace = JSON.parse(
      readFileSync('../../package-lock.json')
    ).packages;
    for (const pkg of ['react', 'react-dom']) {
      const path = `node_modules/${pkg}`;
      const source = workspace[`apps/${app}/${path}`] ?? workspace[path];
      expect(lock.packages[path].version).toBe(source.version);
      expect(paths.filter(entry => entry.endsWith(`/${path}`))).toEqual([]);
    }
    const eslintManifest = readJson('vendor/eslint-config/package.json');
    if (name === 'next') {
      expect(paths).toContain('node_modules/next');
      expect(
        paths.some(path =>
          /node_modules\/(?:vite|@vitejs|react-router|react-router-dom)(?:\/|$)/.test(
            path
          )
        )
      ).toBe(false);
    } else if (name === 'admin') {
      expect(manifest.scripts.test).toBe(
        'node --experimental-vm-modules scripts/jest.mjs'
      );
      expect(manifest.scripts['dev:api']).toBe('vite --mode api');
      expect(manifest.scripts['start:api']).toBe('vite preview --mode api');
      expect(manifest.scripts['build:api']).toContain('vite build --mode api');
      expect(manifest.devDependencies).toHaveProperty('@jest/globals');
      expect(manifest.devDependencies).toHaveProperty('playwright');
      expect(lock.packages['node_modules/playwright'].dev).toBe(true);
      expect(paths).toContain('node_modules/vite');
      expect(paths).toContain('node_modules/react-router');
      expect(
        paths.some(path =>
          /node_modules\/(?:next|@next|eslint-config-next|@tanstack\/(?:eslint-plugin-query|react-query|react-query-devtools|query-core)|msw)(?:\/|$)/.test(
            path
          )
        )
      ).toBe(false);
    } else {
      expect(manifest.main).toBe('expo-router/entry');
      expect(lock.packages['node_modules/react'].version).toBe(
        manifest.dependencies.react
      );
      expect(manifest.scripts['check:types']).toContain('tsc');
      expect(manifest.scripts['check:format']).toContain('prettier --check');
      expect(manifest.scripts).not.toHaveProperty('tsc');
      expect(manifest.scripts).not.toHaveProperty('prettier');
      expect(paths).toEqual(
        expect.arrayContaining([
          'node_modules/expo',
          'node_modules/expo-router',
          'node_modules/react-native',
        ])
      );
      expect(
        paths.some(path =>
          /node_modules\/(?:next|@next|vite|@vitejs|react-router|@tanstack|msw|@tailwindcss|tailwindcss|sonner|playwright)(?:\/|$)/.test(
            path
          )
        )
      ).toBe(false);
      expect(eslintManifest.dependencies).not.toHaveProperty(
        'eslint-plugin-jsx-a11y'
      );
      expect(readJson('vendor/tokens/package.json').exports).not.toHaveProperty(
        ['./styles.css']
      );
    }
    if (name !== 'mobile') {
      expect(
        paths.some(path =>
          /node_modules\/(?:expo|@expo|react-native|@react-native)(?:-|\/|$)/.test(
            path
          )
        )
      ).toBe(false);
    }
    const ui = name === 'mobile' ? 'ui-native' : 'ui';
    const uiManifest = readJson(`vendor/${ui}/package.json`);
    expect(uiManifest.dependencies['@frontend-kit/tokens']).toBe(
      readJson('vendor/tokens/package.json').version
    );
    for (const peer of [
      'react',
      name === 'mobile' ? 'react-native' : 'react-dom',
    ]) {
      expect(uiManifest.peerDependencies).toHaveProperty(peer);
      expect(uiManifest.dependencies).not.toHaveProperty(peer);
    }
    expect(
      paths
        .filter(
          path => path.startsWith('vendor/') && !path.includes('/node_modules/')
        )
        .sort()
    ).toEqual(vendors.map(pkg => `vendor/${pkg}`).sort());
    for (const pkg of vendors) {
      const vendor = readJson(`vendor/${pkg}/package.json`);
      const group = runtime.includes(pkg)
        ? manifest.dependencies
        : manifest.devDependencies;
      expect(group[vendor.name]).toBe(`file:vendor/${pkg}`);
      expect(lock.packages[`node_modules/${vendor.name}`]).toEqual({
        resolved: `vendor/${pkg}`,
        link: true,
      });
      expect(vendor.exports).not.toEqual({});
      for (const path of Object.values(vendor.exports))
        expect(template.files).toHaveProperty([
          `vendor/${pkg}/${path.slice(2)}`,
        ]);
    }
    expect(lock.packages[''].dependencies).toEqual(manifest.dependencies);
    expect(lock.packages[''].devDependencies).toEqual(manifest.devDependencies);
    expect(eslintManifest.dependencies).toHaveProperty(
      'eslint-plugin-boundaries'
    );
    expect(eslintManifest.dependencies).not.toHaveProperty('jest');
    expect(eslintManifest.dependencies).not.toHaveProperty('eslint');
    expect(eslintManifest.devDependencies).toBeUndefined();
    expect(
      Object.keys(lock.packages).some(path =>
        /(?:next-auth|@toast-ui|dompurify|@msw\/serve|node_modules\/turbo$|^apps\/|^packages\/|^\.\.\/)/.test(
          path
        )
      )
    ).toBe(false);
  });

  test('템플릿 원본 경로의 심볼릭 링크를 따라가지 않는다', () => {
    const root = mkdtempSync(join(tmpdir(), 'frontend-kit-source-test-'));
    try {
      mkdirSync(join(root, `apps/${app}`), { recursive: true });
      if (name === 'mobile') {
        writeFileSync(join(root, 'apps/mobile/PRODUCT.md'), 'placeholder');
      }
      writeFileSync(join(root, 'external.mjs'), 'placeholder');
      symlinkSync(
        join(root, 'external.mjs'),
        join(root, `apps/${app}/eslint.config.mjs`)
      );
      expect(() => assembleTemplate(name, root)).toThrow(
        '템플릿 원본에 symlink'
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('공통 에이전트 규칙의 키트 전용 구간과 깨진 링크를 제외한다', () => {
    for (const [path, value] of Object.entries(template.files)) {
      if (!path.endsWith('.md')) continue;
      const content = Buffer.from(value, 'base64').toString('utf8');
      if (name !== 'next')
        expect(content).not.toMatch(
          /Next\.js|nextjs-agent|next\/jest|TanStack Query/
        );
      if (name === 'mobile')
        expect(content).not.toMatch(
          /Vite|Playwright|Tailwind|@frontend-kit\/ui(?!-native)|packages\/ui-native/
        );
      if (path === '.agents/rules/architecture/mobile.md')
        expect(content).toContain("'vendor/ui-native/**'");
      for (const [, link] of content.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
        if (link.startsWith('https://') || link.endsWith('/')) continue;
        expect(template.files).toHaveProperty([
          posix.join(posix.dirname(path), link),
        ]);
      }
      expect(content).not.toMatch(
        /<!-- kit-only:|next-auth|@toast-ui|dompurify|apps\/(?:starter|playground|admin|mobile)|migration-history\.md|\(.*auth\.md\)/i
      );
    }
  });

  test('무시 목록은 독립 프로젝트 루트의 생성 경로를 따른다', () => {
    const ignore = Buffer.from(
      template.files['.gitignore'],
      'base64'
    ).toString();
    expect(ignore).not.toMatch(/apps\/|packages\/cli\/|\.tgz/);
    if (name === 'mobile') {
      expect(ignore.split('\n')).toEqual(
        expect.arrayContaining([
          '.expo/',
          'expo-env.d.ts',
          '/android/',
          '/ios/',
        ])
      );
    } else {
      expect(ignore).not.toMatch(/\.expo|expo-env/);
    }
  });
});

test('잠금 항목 순서가 달라도 선택한 앱의 React 버전을 우선한다', () => {
  const root = mkdtempSync(join(tmpdir(), 'frontend-kit-lock-test-'));
  try {
    const mobile = { version: '19.3.0' };
    const web = { version: '19.3.1' };
    const entries = [
      ['apps/starter/node_modules/react', web],
      ['node_modules/react', mobile],
      ['apps/admin/node_modules/react', web],
    ];
    for (const items of [entries, entries.toReversed()]) {
      writeFileSync(
        join(root, 'package-lock.json'),
        JSON.stringify({
          lockfileVersion: 3,
          packages: Object.fromEntries(items),
        })
      );
      for (const [name, app] of projects) {
        const lock = seedLock(root, { name }, {}, `apps/${app}`);
        expect(lock.packages['node_modules/react']).toEqual(
          name === 'mobile' ? mobile : web
        );
      }
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test.each(projects)(
  '%s 로컬과 패키지 CLI가 같은 파일과 바이트를 생성한다',
  name => {
    const root = mkdtempSync(join(tmpdir(), 'frontend-kit-packed-test-'));
    try {
      mkdirSync(join(root, 'local'));
      cpSync('src', join(root, 'src'), {
        recursive: true,
        filter: name => !name.endsWith('.spec.mjs'),
      });
      writeFileSync(join(root, 'template.json'), JSON.stringify(bundle));
      const project = `standalone.${name}`;
      const local = join(root, 'local', project);
      const packed = join(root, project);
      execFileSync(process.execPath, [
        'src/bin.mjs',
        'create',
        local,
        '--template',
        name,
      ]);
      execFileSync(
        process.execPath,
        ['src/bin.mjs', 'create', project, '--template', name],
        { cwd: root }
      );
      const paths = path => readdirSync(path, { recursive: true }).sort();
      expect(paths(packed)).toEqual(paths(local));
      for (const file of paths(local)) {
        if (!lstatSync(join(local, file)).isFile()) continue;
        expect(
          readFileSync(join(local, file)).equals(
            readFileSync(join(packed, file))
          )
        ).toBe(true);
      }
      const read = file => JSON.parse(readFileSync(join(packed, file), 'utf8'));
      expect(read('package.json').name).toBe(project);
      expect(read('package-lock.json').packages[''].name).toBe(project);
      if (name === 'mobile') {
        expect(read('app.json').expo).toMatchObject({
          name: project,
          slug: 'standalone-mobile',
          scheme: 'frontendkit',
        });
        expect(
          readFileSync(join(packed, 'src/shared/assets/icon.png')).equals(
            readFileSync('../../apps/mobile/src/shared/assets/icon.png')
          )
        ).toBe(true);
      }
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  },
  30000
);

test('CRLF로 체크아웃한 소스와 규칙, 숨김 파일의 줄바꿈을 LF로 통일한다', () => {
  const root = mkdtempSync(join(tmpdir(), 'frontend-kit-crlf-'));
  try {
    for (const file of ['page.tsx', 'AGENTS.md', '.gitignore']) {
      writeFileSync(join(root, file), '첫 줄\r\n둘째 줄\r\n');
      expect(readTemplateFile(root, file).toString()).toBe('첫 줄\n둘째 줄\n');
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('이미지 바이트를 그대로 읽고 텍스트로 위장한 바이너리와 링크를 거부한다', () => {
  const root = mkdtempSync(join(tmpdir(), 'frontend-kit-png-'));
  try {
    const bytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 13, 255]);
    mkdirSync(join(root, 'assets'));
    writeFileSync(join(root, 'assets/icon.png'), bytes);
    writeFileSync(join(root, 'page.tsx'), bytes);
    symlinkSync(join(root, 'assets/icon.png'), join(root, 'icon.png'));
    symlinkSync(join(root, 'assets'), join(root, 'images'));
    expect(readTemplateFile(root, 'assets/icon.png')).toEqual(bytes);
    expect(() => readTemplateFile(root, 'page.tsx')).toThrow('UTF-8');
    expect(() => readTemplateFile(root, 'icon.png')).toThrow('symlink');
    expect(() => readTemplateFile(root, 'images/icon.png')).toThrow('symlink');
    expect(() => readTemplateFile(root, 'assets')).toThrow('원본 파일');
    expect(() => readTemplateFile(root, '../icon.png')).toThrow(
      '잘못된 파일 경로'
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

describe('패키징 재시도와 정리', () => {
  let root;
  let file;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'frontend-kit-repack-'));
    file = join(root, 'template.json');
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  test('이전 형식과 현재 형식이 남아 있어도 다시 조립하고 정리한다', () => {
    writeFileSync(file, JSON.stringify(bundle.templates.next));
    writeTemplate(bundle, file);
    expect(JSON.parse(readFileSync(file, 'utf8')).format).toBe(2);
    writeTemplate(bundle, file);
    expect(readFileSync(file, 'utf8')).toBe(JSON.stringify(bundle));
    cleanTemplate(bundle, file);
    expect(existsSync(file)).toBe(false);
    writeTemplate(bundle, file);
    cleanTemplate(bundle, file);
    expect(existsSync(file)).toBe(false);
  });

  test('원본 형식이더라도 파일이나 내용이 바뀐 템플릿은 그대로 둔다', () => {
    const edited = structuredClone(bundle);
    const files = edited.templates.next.files;
    files['notes.txt'] = Buffer.from('keep this').toString('base64');
    const contents = JSON.stringify(edited);
    writeFileSync(file, contents);
    expect(() => writeTemplate(bundle, file)).toThrow('보존');
    expect(() => cleanTemplate(bundle, file)).toThrow('보존');
    expect(readFileSync(file, 'utf8')).toBe(contents);
  });

  test('패키징 이후 내용이 추가된 파일은 정리하지 않는다', () => {
    writeTemplate(bundle, file);
    const contents = readFileSync(file, 'utf8') + '\n';
    writeFileSync(file, contents);
    expect(() => cleanTemplate(bundle, file)).toThrow('보존');
    expect(readFileSync(file, 'utf8')).toBe(contents);
  });

  test.each([
    'original',
    '{"format":1,"files":{}}',
    '{"format":2,"templates":{"next":{},"admin":{}}}',
  ])('다른 파일을 덮어쓰거나 정리하지 않는다 (%s)', contents => {
    writeFileSync(file, contents);
    expect(() => writeTemplate(bundle, file)).toThrow('보존');
    expect(() => cleanTemplate(bundle, file)).toThrow('보존');
    expect(readFileSync(file, 'utf8')).toBe(contents);
  });

  test.each(['symlink', 'hardlink', 'broken'])(
    '링크와 원본을 보존한다 (%s)',
    kind => {
      const source = join(root, 'source');
      const contents = JSON.stringify(bundle.templates.next);
      if (kind !== 'broken') writeFileSync(source, contents);
      if (kind === 'hardlink') linkSync(source, file);
      else symlinkSync(source, file);
      const original = lstatSync(file);
      expect(() => writeTemplate(bundle, file)).toThrow('보존');
      expect(() => cleanTemplate(bundle, file)).toThrow('보존');
      expect(lstatSync(file).ino).toBe(original.ino);
      if (kind === 'broken') expect(existsSync(source)).toBe(false);
      else expect(readFileSync(source, 'utf8')).toBe(contents);
    }
  );
});

test('동일한 기본 소스의 이전 세 앱 묶음만 갱신한다', () => {
  const root = mkdtempSync(join(tmpdir(), 'kit-profiles-upgrade-'));
  try {
    const file = join(root, 'template.json');
    const legacy = {
      format: 2,
      templates: Object.fromEntries(
        Object.entries(bundle.templates).map(([name, { format, files }]) => [
          name,
          { format, files: { ...files } },
        ])
      ),
    };
    writeFileSync(file, JSON.stringify(legacy));
    writeTemplate(bundle, file);
    cleanTemplate(bundle, file);
    legacy.templates.mobile.files['app.json'] = 'YQ==';
    writeFileSync(file, JSON.stringify(legacy));
    expect(() => writeTemplate(bundle, file)).toThrow('보존');
    expect(readFileSync(file, 'utf8')).toBe(JSON.stringify(legacy));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test.each(['ios', 'android'])(
  '모바일 %s 전용 앱은 해당 번들과 배포 설정만 포함한다',
  platform => {
    const dir = mkdtempSync(join(tmpdir(), 'kit-platform-'));
    const target = join(dir, 'my-mobile');
    const other = platform === 'ios' ? 'android' : 'ios';
    const native = platform === 'ios' ? 'xcode' : 'gradle';
    const project = parseCreateArgs([
      'create',
      target,
      '--template',
      'mobile',
      '--platforms',
      platform,
      '--delivery',
      native + ',eas',
      '--eas',
      'local,cloud',
      '--display-name',
      '서비스 이름',
      '--scheme',
      'example',
    ]);
    try {
      createProject(project, bundle.templates.mobile);
      const read = path => JSON.parse(readFileSync(join(target, path), 'utf8'));
      const { expo } = read('app.json');
      expect(expo).toMatchObject({
        name: '서비스 이름',
        slug: 'my-mobile',
        scheme: 'example',
        platforms: [platform],
      });
      expect(expo).not.toHaveProperty(other);
      const { scripts } = read('package.json');
      expect(scripts.build).toContain('--platform ' + platform);
      expect(scripts.build).not.toContain('--platform ' + other);
      expect(scripts).toHaveProperty(platform + ':build');
      expect(scripts).not.toHaveProperty(other + ':build');
      expect(scripts).toHaveProperty('eas:' + platform + ':local');
      expect(scripts).not.toHaveProperty('eas:' + other + ':local');
      expect(existsSync(join(target, 'scripts/check-native.mjs'))).toBe(true);
      const { build } = read('eas.json');
      expect(build.cloud).not.toHaveProperty(other);
      expect(existsSync(join(target, 'Gemfile'))).toBe(false);
      expect(() =>
        createProject(
          { ...project, target: join(dir, 'bad') },
          { ...bundle.templates.mobile, assets: {} }
        )
      ).toThrow('설정 파일');
      expect(existsSync(join(dir, 'bad'))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
);
test('Next 번들러 선택은 개발과 빌드 양쪽에 적용한다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kit-builder-'));
  try {
    const target = join(dir, 'app');
    const project = parseCreateArgs([
      'create',
      target,
      '--template',
      'next',
      '--bundler',
      'webpack',
    ]);
    createProject(project, bundle.templates.next);
    const { scripts } = JSON.parse(
      readFileSync(join(target, 'package.json'), 'utf8')
    );
    expect(scripts.dev).toBe('next dev --webpack');
    expect(scripts.build).toBe('next build --webpack');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test.each(['ios', 'android'])(
  '%s만 지원하는 앱은 번들과 기기 안내도 해당 플랫폼에 맞춘다',
  platform => {
    const dir = mkdtempSync(join(tmpdir(), 'kit-platform-'));
    try {
      const target = join(dir, 'project');
      const project = parseCreateArgs([
        'create',
        target,
        '--template',
        'mobile',
        '--platforms',
        platform,
      ]);
      createProject(project, bundle.templates.mobile);
      const read = path => readFileSync(join(target, path), 'utf8');
      const omitted =
        platform === 'ios'
          ? /Android|build\/android|TalkBack/
          : /iOS|build\/ios|VoiceOver/;
      for (const path of [
        'README.md',
        'AGENTS.md',
        'PRODUCT.md',
        '.agents/rules/architecture/mobile.md',
        '.agents/rules/testing/unit-testing.md',
      ]) {
        expect(read(path)).not.toMatch(omitted);
      }
      const rule = read('.agents/rules/architecture/mobile.md');
      expect(rule).toContain('`build/' + platform + '/`에');
      expect(rule).toContain(platform === 'ios' ? 'VoiceOver' : 'TalkBack');
      expect(JSON.parse(read('app.json')).expo.platforms).toEqual([platform]);
      expect(JSON.parse(read('package.json')).scripts.build).toContain(
        '--platform ' + platform + ' --output-dir build/' + platform
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
);

test('iOS 빌드 도구 여덟 조합은 요청된 경로 및 준비 안내만 만든다', () => {
  const root = mkdtempSync(join(tmpdir(), 'kit-delivery-'));
  try {
    for (let mask = 0; mask < 8; mask++) {
      const tools = ['xcode', 'fastlane', 'eas'].filter(
        (_, i) => mask & (1 << i)
      );
      const args = tools.length ? ['--delivery', tools.join(',')] : [];
      const target = join(root, 'ios-' + mask);
      const project = parseCreateArgs([
        'create',
        target,
        '--template',
        'mobile',
        '--platforms',
        'ios',
        ...args,
      ]);
      createProject(project, bundle.templates.mobile);
      const { scripts } = JSON.parse(
        readFileSync(join(target, 'package.json'), 'utf8')
      );
      expect(!!scripts['ios:build']).toBe(tools.includes('xcode'));
      expect(!!scripts['eas:ios:cloud']).toBe(tools.includes('eas'));
      expect(!!scripts['fastlane:ios:beta']).toBe(tools.includes('fastlane'));
      expect(existsSync(join(target, 'fastlane/Fastfile'))).toBe(
        tools.includes('fastlane')
      );
      expect(scripts['fastlane:android:build']).toBeUndefined();
      expect(Object.keys(scripts)).not.toContain('postinstall');
      expect(existsSync(join(target, 'scripts/check-native.mjs'))).toBe(
        !!(mask & 3)
      );
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

describe.each(['next', 'admin'])('%s 스타일 설치', template => {
  test.each(['css-modules', 'scss'])(
    '%s 잠금을 선택한 의존성에 맞춰 생성한다',
    style => {
      const root = mkdtempSync(join(tmpdir(), 'frontend-kit-style-'));
      try {
        const snapshot = bundle.templates[template];
        const target = join(root, 'project');
        const project = parseCreateArgs([
          'create',
          target,
          '--template',
          template,
          '--style',
          style,
        ]);
        createProject(project, snapshot);
        const read = name =>
          JSON.parse(readFileSync(join(target, name), 'utf8'));
        const manifest = read('package.json');
        const { packages } = read('package-lock.json');
        expect(packages[''].devDependencies).toEqual(manifest.devDependencies);
        expect(packages['node_modules/tailwindcss']).toBeUndefined();
        expect(packages['node_modules/sass']?.version).toBe(
          style === 'scss' ? '1.109.0' : undefined
        );
        expect(
          Object.keys(packages).some(key =>
            key.startsWith('node_modules/@tailwindcss/')
          )
        ).toBe(false);
        const standard = JSON.parse(
          Buffer.from(snapshot.files['package-lock.json'], 'base64')
        );
        expect(standard.packages['node_modules/sass']).toBeUndefined();
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    },
    15000
  );
});

test.each([
  ['next', 'shadcn', '@radix-ui/react-dialog'],
  ['admin', 'mui', '@mui/material'],
  ['admin', 'antd', 'antd'],
  ['next', 'base', '@base-ui/react'],
  ['next', 'none', 'sonner'],
])(
  '%s의 %s UI 의존성과 로컬 링크를 다시 계산한다',
  (template, ui, dependency) => {
    const root = mkdtempSync(join(tmpdir(), 'frontend-kit-ui-'));
    try {
      const target = join(root, 'app');
      const project = parseCreateArgs([
        'create',
        target,
        '--template',
        template,
        '--ui',
        ui,
      ]);
      createProject(project, bundle.templates[template]);
      const read = name => JSON.parse(readFileSync(join(target, name), 'utf8'));
      const { packages } = read('package-lock.json');
      const manifest = read('package.json');
      expect(packages[''].dependencies).toEqual(manifest.dependencies);
      expect(packages[`node_modules/${dependency}`]).toBeDefined();
      expect(packages['node_modules/sass']).toBeUndefined();
      if (ui === 'none') {
        expect(packages['vendor/ui']).toBeUndefined();
        expect(packages['node_modules/@frontend-kit/ui']).toBeUndefined();
        expect(existsSync(join(target, 'vendor/ui'))).toBe(false);
      } else {
        expect(packages['vendor/ui'].dependencies).toEqual(
          read('vendor/ui/package.json').dependencies
        );
        expect(
          packages[
            'node_modules/' +
              (ui === 'mui' ? '@radix-ui/react-dialog' : '@mui/material')
          ]
        ).toBeUndefined();
      }
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  },
  15000
);

test.each([
  ['next', 'scss', 'none'],
  ['admin', 'tailwind', 'antd'],
])(
  '%s A2UI 프로젝트에 지정한 UI만 남긴다',
  (template, style, ui) => {
    const root = mkdtempSync(join(tmpdir(), 'frontend-kit-a2ui-'));
    try {
      const target = join(root, 'search');
      const project = parseCreateArgs([
        'create',
        target,
        '--template',
        template,
        '--style',
        style,
        '--ui',
        ui,
        '--a2ui',
      ]);
      const snapshot = bundle.templates[template];
      createProject(project, snapshot);
      const read = path => readFileSync(join(target, path), 'utf8');
      const { packages } = JSON.parse(read('package-lock.json'));
      expect(packages['node_modules/@a2ui/react'].version).toBe('0.17.2');
      expect(packages['node_modules/@a2ui/web_core'].version).toBe('0.19.0');
      expect(packages['node_modules/dompurify'].version).toBe('3.5.0');
      expect(Object.keys(packages).filter(key => key.endsWith('/zod'))).toEqual(
        ['node_modules/zod']
      );
      expect(read('src/views/a2ui/model/messages.ts')).toBe(
        readFileSync(
          '../../apps/playground/src/views/a2ui/model/messages.ts',
          'utf8'
        )
      );
      expect(read('src/views/a2ui/ui/catalog.tsx')).toContain(
        ui === 'none' ? '@shared/ui/controls' : 'useController'
      );
      if (template === 'next') {
        expect(read('src/app/a2ui/page.tsx')).toContain('@views/a2ui');
        expect(read('src/views/a2ui/ui/catalog.module.scss')).toContain(
          'var(--'
        );
      } else {
        expect(read('src/app/routes.tsx')).toContain('@views/a2ui');
      }
      expect(snapshot.files).not.toHaveProperty(['src/views/a2ui/index.ts']);
      const standard = JSON.parse(
        Buffer.from(snapshot.files['package-lock.json'], 'base64')
      );
      expect(standard.packages['node_modules/@a2ui/react']).toBeUndefined();
      expect(standard.packages['node_modules/dompurify']).toBeUndefined();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  },
  15000
);

test.each([
  ['stylesheet', 'none'],
  ['stylesheet', 'paper'],
  ['nativewind', 'paper'],
  ['uniwind', 'reusables'],
])(
  '모바일 %s / %s에서 선택한 패키지와 버전만 잠근다',
  (style, ui) => {
    const root = mkdtempSync(join(tmpdir(), 'frontend-kit-native-'));
    try {
      const target = join(root, 'mobile');
      const project = parseCreateArgs([
        'create',
        target,
        '--template',
        'mobile',
        '--style',
        style,
        '--ui',
        ui,
        '--delivery',
        'xcode,gradle,fastlane,eas',
        '--eas',
        'local,cloud',
      ]);
      createProject(project, bundle.templates.mobile);
      const read = path => JSON.parse(readFileSync(join(target, path), 'utf8'));
      const { packages } = read('package-lock.json');
      const manifest = read('package.json');
      expect(packages[''].dependencies).toEqual(manifest.dependencies);
      expect(packages[''].devDependencies).toEqual(manifest.devDependencies);
      expect(packages['vendor/ui-native']).toBeUndefined();
      expect(manifest.scripts).toHaveProperty('fastlane:ios:build');
      expect(manifest.scripts).toHaveProperty('eas:android:cloud');
      expect(packages['node_modules/react-native-paper']?.version).toBe(
        ui === 'paper' ? '5.15.5' : undefined
      );
      expect(packages['node_modules/tailwindcss']?.version).toBe(
        { nativewind: '3.4.19', uniwind: '4.3.3' }[style]
      );
      if (ui === 'paper') {
        expect(packages['node_modules/react-is'].version).toBe('16.13.1');
        expect(
          packages['node_modules/prop-types/node_modules/react-is']
        ).toBeUndefined();
      }
      if (style === 'nativewind') {
        expect(packages['node_modules/arg'].version).toBe('5.0.2');
        expect(
          packages['node_modules/@expo/cli/node_modules/arg']
        ).toBeUndefined();
        expect(packages['node_modules/react-native-reanimated'].version).toBe(
          '4.7.1'
        );
        expect(packages['node_modules/react-native-worklets'].version).toBe(
          '0.13.3'
        );
      }
      expect(packages['node_modules/@tailwindcss/node']?.version).toBe(
        style === 'uniwind' ? '4.3.3' : undefined
      );
      for (const dependency of [
        '@a2ui/react',
        '@frontend-kit/ui',
        'react-router',
        '@tailwindcss/postcss',
        'next',
        'vite',
        'sass',
      ]) {
        expect(packages['node_modules/' + dependency]).toBeUndefined();
      }
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  },
  15000
);
