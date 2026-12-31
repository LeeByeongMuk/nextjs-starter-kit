import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { assembleTemplate } from '../../scripts/assembleTemplate.mjs';
import { applyWebUi } from './webui.mjs';

const asset = path =>
  readFileSync(
    join(import.meta.dirname, '../../template-assets/variants', path)
  );

describe.each(['next', 'admin'])('%s 독립 웹 UI', template => {
  let source;
  beforeAll(() => {
    const { files } = assembleTemplate(template);
    source = new Map(
      Object.entries(files).map(([path, body]) => [
        path,
        Buffer.from(body, 'base64'),
      ])
    );
  }, 30000);

  function generate(ui) {
    const files = new Map(source);
    const read = path => files.get(path).toString();
    const manifest = JSON.parse(read('package.json'));
    applyWebUi({
      template,
      options: { style: 'tailwind', ui },
      files,
      manifest,
      asset,
    });
    const vendor = JSON.parse(read('vendor/ui/package.json'));
    return { files, read, manifest, vendor };
  }

  test('기본 UI 소스와 의존성은 보존한다', () => {
    const { files, manifest } = generate('kit');
    expect(files).toEqual(source);
    expect(manifest).toEqual(JSON.parse(source.get('package.json')));
  });

  test.each(['shadcn', 'mui'])(
    '%s는 기존 UI 공개 경로와 폼·확인 창을 사용한다',
    ui => {
      const { files, read, manifest, vendor } = generate(ui);
      expect(files.get('package-lock.json')).toBe(
        source.get('package-lock.json')
      );
      const packages =
        ui === 'shadcn'
          ? ['@radix-ui/react-dialog', '@radix-ui/react-slot']
          : ['@mui/material', '@emotion/react', '@emotion/styled'];
      for (const name of packages) {
        expect(manifest.dependencies[name]).toMatch(/^\d+\.\d+\.\d+$/);
        expect(vendor.dependencies[name]).toBe(manifest.dependencies[name]);
      }
      for (const name of ['Button', 'Input', 'Dialog']) {
        expect(read('vendor/ui/src/index.ts')).toContain(`default as ${name}`);
        expect(read(`vendor/ui/src/${name}.tsx`)).not.toMatch(
          /clsx|class-variance-authority|\bcn\(/
        );
      }
      expect(read('vendor/ui/src/ConfirmDialog.tsx')).toContain(
        'initialFocusRef={cancelRef}'
      );
      expect(read('vendor/ui/src/Dialog.tsx')).toContain(
        'initialFocusRef?.current'
      );
      expect(read('vendor/ui/src/Toaster.tsx')).toContain('zIndex: 40');
      expect(read('vendor/ui/src/Controls.spec.tsx')).toContain(
        "key: 'Escape'"
      );
      expect(read('jest.setup.ts')).not.toContain('HTMLDialogElement');
      expect(read('README.md')).toContain(
        ui === 'mui' ? 'Material UI' : 'shadcn/ui'
      );
      if (template === 'next') {
        expect(read('src/app/Page.spec.tsx')).toContain('within(reopened)');
        expect(read('.agents/rules/testing/unit-testing.md')).not.toContain(
          'showModal'
        );
      } else {
        const browser = read('e2e/admin.e2e.ts');
        expect(browser).toContain("page.getByRole('dialog')).toBeVisible()");
        expect(browser).toContain(
          "page.getByRole('navigation')).toHaveCount(0)"
        );
        expect(browser).toContain('includeHidden: detail');
        expect(read('vite.config.ts')).toContain(`name: '${ui}'`);
        expect(read('vite.config.ts')).toContain('codeSplitting');
        expect(read('src/shared/ui/data-list/ui/PageControls.tsx')).toContain(
          '[aria-modal="true"]'
        );
      }
    }
  );

  test('shadcn/ui에 원본 출처, 라이선스, 색상 연결과 프로젝트 별칭을 포함한다', () => {
    const { read, manifest } = generate('shadcn');
    expect(manifest.dependencies['@mui/material']).toBeUndefined();
    expect(JSON.parse(read('components.json'))).toMatchObject({
      rsc: template === 'next',
      style: 'new-york',
      aliases: { ui: '@shared/ui' },
      tailwind: { css: 'src/styles/globals.css', cssVariables: true },
    });
    expect(read('README.md')).toMatch(
      /github.com\/shadcn-ui\/ui\/tree\/[0-9a-f]{40}/
    );
    expect(read('vendor/ui/LICENSE.shadcn.md')).toContain(
      'Copyright (c) 2023 shadcn'
    );
    expect(read('vendor/ui/src/Button.tsx')).toContain('@radix-ui/react-slot');
    expect(read('vendor/ui/src/Input.tsx')).toContain('data-slot="input"');
    expect(read('vendor/ui/src/Dialog.tsx')).toContain(
      'DialogPrimitive.Portal'
    );
    expect(read('vendor/ui/src/styles.css')).toContain(
      '--color-primary: var(--accent)'
    );
  });

  test('Material UI는 앱 환경에 맞춰 스타일을 수집하고 토큰을 연결한다', () => {
    const { files, read, manifest } = generate('mui');
    expect(files.has('components.json')).toBe(false);
    expect(manifest.dependencies['@radix-ui/react-dialog']).toBeUndefined();
    expect(read('vendor/ui/src/Button.tsx')).toContain('@mui/material/Button');
    expect(read('vendor/ui/src/Input.tsx')).toContain('inputRef={ref}');
    expect(read('vendor/ui/src/Dialog.tsx')).toContain('@mui/material/Dialog');
    expect(read('vendor/ui/src/MaterialProvider.tsx')).toContain(
      'colorScheme(palette.dark)'
    );
    expect(read('src/styles/globals.css')).toMatch(
      /^@layer theme, base, mui, components, utilities;/
    );
    if (template === 'next') {
      expect(read('src/app/layout.tsx')).toContain(
        '@mui/material-nextjs/v16-appRouter'
      );
      expect(read('src/app/layout.tsx')).toContain('enableCssLayer: true');
      expect(manifest.dependencies['@mui/material-nextjs']).toBe(
        manifest.dependencies['@mui/material']
      );
      expect(manifest.dependencies['@emotion/cache']).toMatch(
        /^\d+\.\d+\.\d+$/
      );
    } else {
      expect(read('src/app/main.tsx')).toContain(
        'StyledEngineProvider enableCssLayer'
      );
      expect(manifest.dependencies['@mui/material-nextjs']).toBeUndefined();
    }
  });
});

test('변경된 템플릿의 연결 지점이 사라지면 생성을 중단한다', () => {
  const files = new Map([
    ['vendor/ui/package.json', Buffer.from('{"dependencies":{}}')],
    ['vendor/ui/src/styles.css', Buffer.from('')],
  ]);
  expect(() =>
    applyWebUi({
      template: 'next',
      options: { ui: 'shadcn' },
      files,
      manifest: { dependencies: {} },
      asset,
    })
  ).toThrow('vendor/ui/src/styles.css');
});
