const dependencies = {
  shadcn: {
    '@radix-ui/react-slot': '1.5.5',
    '@radix-ui/react-dialog': '1.3.7',
  },
  mui: {
    '@mui/material': '9.6.0',
    '@emotion/react': '11.14.0',
    '@emotion/styled': '11.14.1',
  },
};

const json = data => Buffer.from(`${JSON.stringify(data, null, 2)}\n`);

function replace(files, path, pattern, replacement) {
  const before = files.get(path).toString();
  const after = before.replace(pattern, replacement);
  if (before === after) throw new Error(`UI 템플릿을 확인하세요. ${path}`);
  files.set(path, Buffer.from(after));
}

function addShadcn({ template, files, asset }) {
  files.set('vendor/ui/LICENSE.shadcn.md', asset('webui/shadcn/LICENSE.md'));
  files.set(
    'components.json',
    json({
      $schema: 'https://ui.shadcn.com/schema.json',
      style: 'new-york',
      rsc: template === 'next',
      tsx: true,
      tailwind: {
        config: '',
        css: 'src/styles/globals.css',
        baseColor: 'neutral',
        cssVariables: true,
        prefix: '',
      },
      aliases: {
        components: '@shared/ui',
        ui: '@shared/ui',
        utils: '@shared/lib/utils',
        lib: '@shared/lib',
        hooks: '@shared/lib',
      },
    })
  );
  replace(
    files,
    'vendor/ui/src/styles.css',
    '@theme inline {',
    `@theme inline {
  --color-background: var(--paper);
  --color-foreground: var(--ink);
  --color-primary: var(--accent);
  --color-primary-foreground: var(--inverse);
  --color-input: var(--line);
  --color-ring: var(--accent);
  --color-muted-foreground: var(--muted);
  --color-destructive: var(--danger);`
  );
}

function addMaterial({ template, files, manifest, asset }) {
  files.set(
    'vendor/ui/src/MaterialProvider.tsx',
    asset('webui/mui/MaterialProvider.tsx')
  );
  replace(
    files,
    'vendor/ui/src/index.ts',
    'export { default as Spinner }',
    `export { default as MaterialProvider } from './MaterialProvider';
export { default as Spinner }`
  );
  replace(
    files,
    'src/styles/globals.css',
    /^/,
    '@layer theme, base, mui, components, utilities;\n'
  );
  if (template === 'next') {
    Object.assign(manifest.dependencies, {
      '@mui/material-nextjs': '9.6.0',
      '@emotion/cache': '11.14.0',
    });
    const path = 'src/app/layout.tsx';
    replace(
      files,
      path,
      "import { Toaster } from '@frontend-kit/ui';",
      `import { MaterialProvider, Toaster } from '@frontend-kit/ui';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v16-appRouter';`
    );
    replace(
      files,
      path,
      /        <Provider>[\s\S]+?        <Toaster \/>/,
      children =>
        `        <AppRouterCacheProvider options={{ enableCssLayer: true }}>
          <MaterialProvider>
${children.replace(/^/gm, '    ')}
          </MaterialProvider>
        </AppRouterCacheProvider>`
    );
    return;
  }
  const path = 'src/app/main.tsx';
  replace(
    files,
    path,
    "import { StrictMode } from 'react';",
    `import { MaterialProvider } from '@frontend-kit/ui';
import { StyledEngineProvider } from '@mui/material/styles';
import { StrictMode } from 'react';`
  );
  replace(
    files,
    path,
    '    <RouterProvider router={router} />',
    `    <StyledEngineProvider enableCssLayer>
      <MaterialProvider>
        <RouterProvider router={router} />
      </MaterialProvider>
    </StyledEngineProvider>`
  );
}

/** 상세 주소 복원 시 포털이 배경을 숨기는 동안과 닫힌 뒤의 접근성을 구분한다. */
export function adaptAdminPortalTests(files) {
  const path = 'e2e/admin.e2e.ts';
  replace(
    files,
    path,
    `        await expect(
          page.getByRole('navigation', { name: '관리 메뉴' })
        ).toBeVisible();`,
    `        const params = new URL(page.url()).searchParams;
        const detail = params.has('member') || params.has('post');
        if (detail) {
          await expect(page.getByRole('dialog')).toBeVisible();
          await expect(page.getByRole('navigation')).toHaveCount(0);
        }
        await expect(
          page.getByRole('navigation', {
            name: '관리 메뉴',
            includeHidden: detail,
          })
        ).toBeVisible();`
  );
  replace(
    files,
    path,
    `  await button(page, '취소').click();
  await expect(page.locator('#member-9')).toBeVisible();`,
    `  await button(page, '취소').click();
  await expect(
    page.getByRole('navigation', { name: '관리 메뉴' })
  ).toBeVisible();
  await expect(page.locator('#member-9')).toBeVisible();`
  );
}

function adaptPortals({ template, files }) {
  // 포털은 브라우저의 최상위 레이어를 사용하지 않으므로 알림을 대화상자 아래에 둔다.
  replace(
    files,
    'vendor/ui/src/Toaster.tsx',
    "{ '--width': '28rem' }",
    "{ '--width': '28rem', zIndex: 40 }"
  );
  replace(
    files,
    'jest.setup.ts',
    /\/\/ jsdom은 <dialog>[\s\S]+?\n};\n\n(?=beforeAll|afterEach)/,
    ''
  );
  if (template === 'admin') {
    adaptAdminPortalTests(files);
    replace(
      files,
      'src/shared/ui/data-list/ui/PageControls.tsx',
      'dialog[open]',
      '[aria-modal="true"]'
    );
    return;
  }
  const test = 'src/app/Page.spec.tsx';
  replace(
    files,
    test,
    'expect(reset).toHaveFocus();',
    'await waitFor(() => expect(reset).toHaveFocus());'
  );
  replace(
    files,
    test,
    'fireEvent.click(within(dialog).getByRole',
    `const reopened = screen.getByRole('alertdialog');
    fireEvent.click(within(reopened).getByRole`
  );
  const conventions = '.agents/rules/code-style/code-conventions.md';
  replace(files, conventions, '네이티브 `<dialog>`의', '`@frontend-kit/ui`의');
  replace(
    files,
    conventions,
    /열린 `<dialog>`.+/,
    '대화상자를 닫을 때는 상위에서 `open`을 갱신한다'
  );
  const testing = '.agents/rules/testing/unit-testing.md';
  replace(files, testing, ', `<dialog>` 보완', '');
  replace(
    files,
    testing,
    /jsdom은 `<dialog>`.+/,
    '포털은 `screen`에서 열 때마다 새로 찾는다. 여는 버튼에 `focus()`한 뒤 대화상자를 열고, 닫은 후 `waitFor`로 초점 복귀를 확인한다. Esc와 초점 가두기, 배경 비활성화는 실제 브라우저에서 확인한다.'
  );
}

/** 편집기가 사용하는 청크 분할을 유지하면서 선택한 UI 라이브러리만 분리한다. */
export function splitAdminUi(files, ui) {
  const scopes = {
    shadcn: '@radix-ui',
    mui: '@(mui|emotion)',
    antd: '(antd|@ant-design|@rc-component)',
    base: '@(base-ui|floating-ui)',
  };
  const groups = [];
  if (ui === 'antd' || ui === 'base')
    groups.push(['react', '(react|react-dom|scheduler)']);
  groups.push([ui, scopes[ui]]);
  addAdminChunks(files, groups);
}

export function addAdminChunks(files, groups) {
  const path = 'vite.config.ts';
  const editor = files.get(path).toString().includes("name: 'editor-text'");
  const chunks = groups
    .map(
      ([name, pattern]) => String.raw`              {
                name: '${name}',${editor || name === 'zod' ? '\n                entriesAware: true,' : ''}
                test: /node_modules[\\/]${pattern}[\\/]/,
              },`
    )
    .join('\n');
  if (files.get(path).toString().includes('codeSplitting: {')) {
    replace(
      files,
      path,
      '            groups: [\n',
      `            groups: [\n${chunks}\n`
    );
    return;
  }
  replace(
    files,
    path,
    "build: { outDir: api ? 'out/api' : 'build' },",
    `build: {
      outDir: api ? 'out/api' : 'build',
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
${chunks}
            ],
          },
        },
      },
    },`
  );
}

function addGuide({ files, asset, options: { ui }, template }) {
  const name = ui === 'mui' ? 'Material UI' : 'shadcn/ui';
  const guide = asset(`webui/${ui}/guide.md`).toString();
  const integration =
    template === 'next'
      ? '[Next.js App Router 연동](https://mui.com/material-ui/integrations/nextjs/)은 `src/app/layout.tsx`에서 설정합니다. `AppRouterCacheProvider`가 스트리밍 중 생성된 스타일을 문서의 `head`에 모읍니다.'
      : '`src/app/main.tsx`에서 `StyledEngineProvider`의 `enableCssLayer`를 유지하세요. Vite로 실행할 때도 Material UI가 `mui` 레이어에 스타일을 추가합니다.';
  replace(
    files,
    'README.md',
    /\n$/,
    ui === 'mui' ? `\n\n${guide}\n${integration}\n` : `\n\n${guide}`
  );
  replace(
    files,
    'AGENTS.md',
    /^- /m,
    `- ${name} 기반 버튼·입력·대화상자는 \`@frontend-kit/ui\`의 공개 API를 사용합니다.\n- `
  );
  replace(
    files,
    '.agents/rules/infra/library-decisions.md',
    /\n$/,
    `\n\n## ${name}\n\n버튼·입력·대화상자는 ${name}을 사용한다. 앱에서는 \`@frontend-kit/ui\`를 통해 접근하고 공통 색상과 초점 동작을 유지한다. 설치 구성과 수정 경로는 [README](../../../README.md)를 참고한다.\n`
  );
}

/** 웹 UI 구현과 앱의 렌더링 환경을 함께 설정한다. */
export function applyWebUi(context) {
  const {
    options: { ui },
    files,
    manifest,
    asset,
  } = context;
  if (!Object.hasOwn(dependencies, ui)) return;
  const vendor = JSON.parse(files.get('vendor/ui/package.json'));
  Object.assign(manifest.dependencies, dependencies[ui]);
  Object.assign(vendor.dependencies, dependencies[ui]);
  files.set('vendor/ui/package.json', json(vendor));
  for (const name of ['Button', 'Input', 'Dialog']) {
    files.set(`vendor/ui/src/${name}.tsx`, asset(`webui/${ui}/${name}.tsx`));
  }
  files.set(
    'vendor/ui/src/Controls.spec.tsx',
    asset('webui/Controls.spec.tsx')
  );
  if (ui === 'mui') addMaterial(context);
  else addShadcn(context);
  if (context.template === 'admin')
    splitAdminUi(context.files, context.options.ui);
  adaptPortals(context);
  addGuide(context);
}
