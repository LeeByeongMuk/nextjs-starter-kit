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

function fixture() {
  write('package.json', {
    name: 'fixture',
    workspaces: ['apps/*', 'packages/*'],
  });
  for (const name of ['one', 'two', 'admin']) {
    write(`apps/${name}/package.json`, { name: `@frontend-kit/${name}` });
    write(`apps/${name}/tsconfig.json`, {
      compilerOptions: {
        paths: {
          '@shared/*': ['./src/shared/*'],
          '@features/*': ['./src/features/*'],
          '@views/*': ['./src/views/*'],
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

test.each(['@views/home', '@frontend-kit/ui'])(
  'Admin 진입점에서 공개 API %s를 허용한다',
  async source => {
    fixture();
    expect(
      await lintAt('apps/admin', 'src/app/main.tsx', code(source), adminConfig)
    ).toEqual([]);
  }
);

test.each([
  ['src/shared/lib/value.ts', '@views/home', 'boundaries/dependencies'],
  ['src/app/main.tsx', '@features/item/model/item', 'boundaries/dependencies'],
  ['src/app/main.tsx', '@frontend-kit/one', 'workspace/imports'],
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
  ['apps/one', 'src/views/home/index.ts', '@frontend-kit/ui/src/index'],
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

test('React, Next 조합에서도 기존 주석 및 훅 규칙을 적용한다', async () => {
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
  const brokenHook =
    'import { useState } from "react";\nexport function Button() { if (true) useState(0); return null; }\n';
  expect(
    await lintAt('packages/ui', 'src/Button.tsx', brokenHook, reactConfig)
  ).toContain('react-hooks/rules-of-hooks');
  expect(
    await lintAt('apps/admin', 'src/app/main.tsx', brokenHook, adminConfig)
  ).toContain('react-hooks/rules-of-hooks');
});

test.each([
  ['base', ts.ModuleResolutionKind.Bundler],
  ['react', ts.ModuleResolutionKind.Bundler],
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
