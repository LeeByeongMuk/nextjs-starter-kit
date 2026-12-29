import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { ESLint } from 'eslint';
import ts from 'typescript';

import base from './base.mjs';
import fsdConfig from './fsd.mjs';
import nativeConfig from './native.mjs';
import nextConfig from './next.mjs';
import reactConfig from './react.mjs';
import workspaceConfig from './workspace.mjs';

let root;
const write = (path, value) => {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(
    file,
    typeof value === 'string' ? value : JSON.stringify(value)
  );
};

const nativePackages = ['core', 'tokens', 'ui-native'];

function writeNativePackages(directory) {
  for (const name of nativePackages) {
    const exports = { '.': './src/index.ts' };
    if (name === 'core') {
      exports['./board'] = './src/board.ts';
      write(`${directory}/core/src/board.ts`, 'export const value = 1;\n');
      exports['./notices'] = './src/notices.ts';
      write(`${directory}/core/src/notices.ts`, 'export const value = 1;\n');
    }
    if (directory === 'packages' && name === 'tokens')
      exports['./styles.css'] = './src/styles.css';
    write(`${directory}/${name}/package.json`, {
      name: `@frontend-kit/${name}`,
      exports,
    });
    write(`${directory}/${name}/src/index.ts`, 'export const value = 1;\n');
  }
}

function fixture() {
  write('package.json', {
    name: 'fixture',
    workspaces: ['apps/*', 'packages/*'],
  });
  for (const name of ['one', 'two', 'admin', 'mobile']) {
    write(`apps/${name}/package.json`, { name: `@frontend-kit/${name}` });
    write(`apps/${name}/tsconfig.json`, {
      compilerOptions: {
        paths: {
          '@shared/*': ['./src/shared/*'],
          '@features/*': ['./src/features/*'],
          '@views/*': ['./src/views/*'],
          '@frontend-kit/*': ['../../packages/*/src/index.ts'],
        },
      },
    });
    write(`apps/${name}/src/shared/lib/value.ts`, 'export const value = 1;\n');
    write(
      `apps/${name}/src/features/item/index.ts`,
      'export { item } from "./model/item";\n'
    );
    write(
      `apps/${name}/src/features/item/model/item.ts`,
      'export const item = 1;\n'
    );
    write(
      `apps/${name}/src/features/other/index.ts`,
      'export const other = 2;\n'
    );
    write(`apps/${name}/src/views/home/index.ts`, 'export const home = 1;\n');
  }
  writeNativePackages('packages');
  write(
    'apps/one/src/app/page.tsx',
    'export default function Page() { return null; }\n'
  );
  write('packages/ui/package.json', {
    name: '@frontend-kit/ui',
    exports: { '.': './src/index.ts' },
  });
  write('packages/ui/src/index.ts', 'export const button = 1;\n');
}

beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'frontend-kit-lint-test-')));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const ruleIds = result => result[0].messages.map(message => message.ruleId);
const code = source =>
  `import * as dependency from "${source}";\nexport { dependency };\n`;

async function lintAt(consumer, file, source, config) {
  const cwd = join(root, consumer);
  const eslint = new ESLint({
    cwd,
    overrideConfigFile: true,
    overrideConfig: config(cwd),
  });
  return ruleIds(await eslint.lintText(source, { filePath: file }));
}

const fsdOnly = app => [...base, fsdConfig(app), workspaceConfig(app)];
const adminConfig = app => [...reactConfig(app), fsdConfig(app)];
const mobileConfig = app => [...nativeConfig(app), fsdConfig(app)];

test.each([
  '@views/home',
  '@frontend-kit/core/board',
  '@frontend-kit/core/notices',
  ...nativePackages.map(name => `@frontend-kit/${name}`),
])('모바일 라우트에서 공개 API %s를 허용한다', async source => {
  fixture();
  expect(
    await lintAt('apps/mobile', 'src/app/index.tsx', code(source), mobileConfig)
  ).toEqual([]);
});

test.each([
  ['src/app/index.tsx', '@features/item/model/item', 'boundaries/dependencies'],
  ['src/shared/lib/value.ts', '@views/home', 'boundaries/dependencies'],
  ['src/app/index.tsx', '../views/home', 'fsd/relative-imports'],
  ['src/app/_layout.tsx', '@frontend-kit/admin', 'workspace/imports'],
  ['src/app/index.tsx', '@frontend-kit/core/src/notices', 'workspace/imports'],
  ['app.config.ts', '../one/src/app/page', 'workspace/imports'],
  [
    'src/app/index.tsx',
    '@frontend-kit/ui-native/src/index',
    'workspace/imports',
  ],
])(
  '모바일 앱에서 잘못된 참조를 차단한다 (%s, %s)',
  async (file, source, rule) => {
    fixture();
    expect(
      await lintAt('apps/mobile', file, code(source), mobileConfig)
    ).toContain(rule);
  }
);

test.each(nativePackages)(
  '독립 모바일 앱도 %s의 공개 API만 사용한다',
  async name => {
    write('package.json', { name: 'mobile-app' });
    write('tsconfig.json', {
      compilerOptions: {
        paths: { '@frontend-kit/*': ['./vendor/*/src/index.ts'] },
      },
    });
    writeNativePackages('vendor');
    const lint = source =>
      lintAt('', 'src/app/index.tsx', code(source), mobileConfig);
    expect(await lint(`@frontend-kit/${name}`)).toEqual([]);
    if (name === 'core') {
      expect(await lint('@frontend-kit/core/board')).toEqual([]);
      expect(await lint('@frontend-kit/core/src/board')).toContain(
        'workspace/imports'
      );
      expect(await lint('@frontend-kit/core/notices')).toEqual([]);
      expect(await lint('@frontend-kit/core/src/notices')).toContain(
        'workspace/imports'
      );
    }
    expect(await lint(`@frontend-kit/${name}/src/index`)).toContain(
      'workspace/imports'
    );
    expect(await lint(`@frontend-kit/${name}/styles.css`)).toContain(
      'workspace/imports'
    );
    expect(await lint(`../../vendor/${name}/src/index`)).toContain(
      'workspace/imports'
    );
    expect(
      await lintAt(
        '',
        `vendor/${name}/src/index.ts`,
        code('@views/home'),
        mobileConfig
      )
    ).toContain('workspace/imports');
  }
);

test.each([
  ['apps/mobile', 'src/app/index.tsx', mobileConfig, code('@frontend-kit/ui')],
  [
    'apps/mobile',
    'src/app/index.tsx',
    mobileConfig,
    "import '@frontend-kit/ui/styles.css';",
  ],
  [
    'apps/mobile',
    'src/app/index.tsx',
    mobileConfig,
    "import '@frontend-kit/tokens/styles.css';",
  ],
  [
    'packages/ui-native',
    'src/index.ts',
    nativeConfig,
    "export * from 'react-dom';",
  ],
  [
    'apps/mobile',
    'src/app/index.tsx',
    mobileConfig,
    "require('react-dom/client');",
  ],
  [
    'apps/admin',
    'src/app/main.tsx',
    adminConfig,
    code('@frontend-kit/ui-native'),
  ],
  [
    'apps/one',
    'src/app/page.tsx',
    nextConfig,
    "import('@frontend-kit/ui-native');",
  ],
])(
  '플랫폼 전용 UI의 잘못된 참조를 차단한다 (%s, %s, %p, %s)',
  async (consumer, file, preset, source) => {
    fixture();
    expect(await lintAt(consumer, file, source, preset)).toContain(
      'workspace/imports'
    );
  }
);

test('네이티브 프리셋은 브라우저 전역이나 웹 접근성 플러그인을 전제하지 않는다', async () => {
  fixture();
  const cwd = join(root, 'apps/mobile');
  const eslint = new ESLint({
    cwd,
    overrideConfigFile: true,
    overrideConfig: mobileConfig(cwd),
  });
  const config = await eslint.calculateConfigForFile('src/app/index.tsx');
  expect(config.languageOptions.globals).toHaveProperty('__DEV__', 'readonly');
  expect(config.languageOptions.globals).not.toHaveProperty('window');
  expect(config.languageOptions.globals).not.toHaveProperty('document');
  expect(config.plugins).not.toHaveProperty('jsx-a11y');
  expect(await eslint.isPathIgnored('.expo/types/router.d.ts')).toBe(true);
  expect(await eslint.isPathIgnored('expo-env.d.ts')).toBe(true);
});

test.each([
  '@views/home',
  '@frontend-kit/ui',
  '@frontend-kit/core/board',
  '@frontend-kit/core/notices',
  '@frontend-kit/tokens/styles.css',
])('Admin 진입점에서 공개 API %s를 허용한다', async source => {
  fixture();
  expect(
    await lintAt('apps/admin', 'src/app/main.tsx', code(source), adminConfig)
  ).toEqual([]);
});

test.each([
  ['src/shared/lib/value.ts', '@views/home', 'boundaries/dependencies'],
  ['src/app/main.tsx', '@features/item/model/item', 'boundaries/dependencies'],
  ['src/app/main.tsx', '@frontend-kit/one', 'workspace/imports'],
  ['src/app/main.tsx', '@frontend-kit/core/src/notices', 'workspace/imports'],
  ['vite.config.ts', '../two/src/shared/lib/value', 'workspace/imports'],
])('Admin에서 잘못된 참조를 차단한다 (%s, %s)', async (file, source, rule) => {
  fixture();
  expect(await lintAt('apps/admin', file, code(source), adminConfig)).toContain(
    rule
  );
});

test('FSD 공개 API의 정상 참조는 허용한다', async () => {
  fixture();
  expect(
    await lintAt(
      'apps/one',
      'src/views/home/index.ts',
      code('@features/item'),
      fsdOnly
    )
  ).not.toContain('boundaries/dependencies');
});

test.each([
  ['src/shared/lib/value.ts', '@features/item', 'boundaries/dependencies'],
  [
    'src/features/item/model/item.ts',
    '@features/other',
    'boundaries/dependencies',
  ],
  [
    'src/views/home/index.ts',
    '@features/item/model/item',
    'boundaries/dependencies',
  ],
  ['src/views/home/index.ts', '../../features/item', 'fsd/relative-imports'],
  ['src/features/item/model/item.ts', '@features/item', 'fsd/relative-imports'],
])('FSD 위반을 차단한다 (%s, %s)', async (file, source, rule) => {
  fixture();
  expect(await lintAt('apps/one', file, code(source), fsdOnly)).toContain(rule);
});

test.each([
  [
    'apps/one',
    'src/views/home/index.ts',
    '@frontend-kit/two/src/shared/lib/value',
  ],
  [
    'apps/one',
    'src/views/home/index.ts',
    '../../../../two/src/shared/lib/value',
  ],
  ['packages/ui', 'src/index.ts', '@frontend-kit/one'],
  ['packages/ui', 'src/index.ts', '@shared/lib/value'],
  ['packages/core', 'src/index.ts', '@frontend-kit/mobile'],
  ['packages/tokens', 'src/index.ts', '@frontend-kit/ui-native/src/index'],
  ['packages/ui-native', 'src/index.ts', '../../tokens/src/index'],
  ['packages/ui-native', 'src/index.ts', '@shared/lib/value'],
  ['apps/one', 'src/views/home/index.ts', '@frontend-kit/ui/src/index'],
  ['apps/one', 'src/views/home/index.ts', '@frontend-kit/core/src/notices'],
])(
  '워크스페이스 공개 경로 위반을 차단한다 (%s, %s)',
  async (consumer, file, source) => {
    fixture();
    expect(
      await lintAt(consumer, file, code(source), dir => [
        ...base,
        workspaceConfig(dir),
      ])
    ).toContain('workspace/imports');
  }
);

test.each(['react', 'next'])(
  '독립 앱 이름 %s와 동일한 외부 패키지 이름을 허용한다',
  async name => {
    write('package.json', { name });
    write('src/app/page.ts', 'export {};\n');
    expect(
      await lintAt('', 'src/app/page.ts', code(name), dir => [
        ...base,
        workspaceConfig(dir),
      ])
    ).not.toContain('workspace/imports');
  }
);

test('독립 앱의 vendor 패키지는 앱 내부를 참조할 수 없다', async () => {
  write('package.json', { name: 'react' });
  write('vendor/ui/package.json', {
    name: '@frontend-kit/ui',
    exports: { '.': './src/index.ts' },
  });
  write('src/app/page.ts', 'export {};\n');
  expect(
    await lintAt(
      '',
      'vendor/ui/src/index.ts',
      code('../../../src/app/page'),
      dir => [...base, workspaceConfig(dir)]
    )
  ).toContain('workspace/imports');
});

test('웹과 네이티브 프리셋에서 기존 주석 및 훅 규칙을 적용한다', async () => {
  fixture();
  const brokenComment = '// 파일 헤더\n\nexport const value = 1;\n';
  expect(
    await lintAt(
      'apps/one',
      'src/shared/lib/value.ts',
      brokenComment,
      nextConfig
    )
  ).toContain('comments/comment-conventions');
  expect(
    await lintAt(
      'apps/mobile',
      'src/app/index.tsx',
      brokenComment,
      mobileConfig
    )
  ).toContain('comments/comment-conventions');
  const brokenHook =
    'import { useState } from "react";\nexport function Button() { if (true) useState(0); return null; }\n';
  expect(
    await lintAt('packages/ui', 'src/Button.tsx', brokenHook, reactConfig)
  ).toContain('react-hooks/rules-of-hooks');
  expect(
    await lintAt('apps/admin', 'src/app/main.tsx', brokenHook, adminConfig)
  ).toContain('react-hooks/rules-of-hooks');
  expect(
    await lintAt(
      'packages/ui-native',
      'src/Button.tsx',
      brokenHook,
      nativeConfig
    )
  ).toContain('react-hooks/rules-of-hooks');
});

test.each([
  ['base', ts.ModuleResolutionKind.Bundler],
  ['react', ts.ModuleResolutionKind.Bundler],
  ['native', ts.ModuleResolutionKind.Bundler],
  ['next', ts.ModuleResolutionKind.Bundler],
  ['node', ts.ModuleResolutionKind.NodeNext],
])(
  '공통 TypeScript %s 설정을 소비 프로젝트에서 해석한다',
  (preset, resolution) => {
    write('source.ts', 'export {};');
    write('tsconfig.json', {
      extends: resolve(process.cwd(), `../typescript-config/${preset}.json`),
      files: ['source.ts'],
    });
    const parsed = ts.getParsedCommandLineOfConfigFile(
      join(root, 'tsconfig.json'),
      {},
      {
        ...ts.sys,
        onUnRecoverableConfigFileDiagnostic: diagnostic => {
          throw new Error(
            ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')
          );
        },
      }
    );
    expect(parsed.errors).toEqual([]);
    expect(parsed.options).toMatchObject({
      strict: true,
      noEmit: true,
      moduleResolution: resolution,
    });
    if (preset === 'native') {
      expect(parsed.options).toMatchObject({
        jsx: ts.JsxEmit.ReactJSX,
        lib: ['lib.esnext.d.ts'],
        customConditions: ['react-native'],
      });
    }
    expect(parsed.fileNames).toEqual([join(root, 'source.ts')]);
  }
);

test.each([
  '@shared/../../../two/src/shared/lib/value',
  '@views/home/../../../../two/src/shared/lib/value',
  '@shared/../../../../node_modules/@frontend-kit/ui/src/Button',
])('FSD 경로 별칭의 경계 이탈을 차단한다: %s', async source => {
  fixture();
  const result = await lintAt(
    'apps/one',
    'src/views/home/index.ts',
    code(source),
    fsdOnly
  );
  expect(result).toContain('fsd/relative-imports');
  expect(result).toContain('workspace/imports');
});

test.each(['next.config.js', 'jest.setup.ts'])(
  '구성 파일 %s에서도 앱 간 import를 차단한다',
  async file => {
    fixture();
    const result = await lintAt(
      'apps/one',
      file,
      code('../two/src/shared/lib/value'),
      nextConfig
    );
    expect(result).toContain('workspace/imports');
  }
);

test('구성 파일의 별칭 경계 이탈과 독립 앱의 vendor deep import를 막는다', async () => {
  fixture();
  expect(
    await lintAt(
      'apps/one',
      'jest.setup.ts',
      code('@shared/../../../two/src/shared/lib/value'),
      nextConfig
    )
  ).toContain('workspace/imports');
  mkdirSync(join(root, 'standalone'), { recursive: true });
  write('standalone/package.json', { name: 'next' });
  write(
    'standalone/src/app/page.tsx',
    'export default function Page() { return null; }\n'
  );
  write('standalone/vendor/ui/package.json', {
    name: '@frontend-kit/ui',
    exports: { '.': './src/index.ts' },
  });
  write('standalone/vendor/ui/src/index.ts', 'export const value = 1;');
  expect(
    await lintAt(
      'standalone',
      'next.config.js',
      code('./vendor/ui/src/index'),
      nextConfig
    )
  ).toContain('workspace/imports');
});

test('TypeScript import type의 별칭 경계 이탈도 막는다', async () => {
  fixture();
  const source =
    'export type Value = import("@shared/../../../two/src/shared/lib/value").Value;';
  expect(
    await lintAt('apps/one', 'src/views/home/index.ts', source, fsdOnly)
  ).toContain('fsd/relative-imports');
});
