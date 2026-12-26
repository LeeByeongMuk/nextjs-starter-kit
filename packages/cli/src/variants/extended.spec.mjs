import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { assembleTemplate } from '../../scripts/assembleTemplate.mjs';
import { applyExtended } from './extended.mjs';

const asset = path =>
  readFileSync(
    join(import.meta.dirname, '../../template-assets/variants', path)
  );

describe.each(['next', 'admin'])('%s UI 선택', template => {
  let original;
  beforeAll(() => {
    const snapshot = assembleTemplate(template);
    original = new Map(
      Object.entries(snapshot.files).map(([path, encoded]) => [
        path,
        Buffer.from(encoded, 'base64'),
      ])
    );
  }, 30000);

  test.each([
    ['antd', 'Ant Design', 'antd', '6.7.5'],
    ['base', 'Base UI', '@base-ui/react', '1.10.0'],
  ])(
    '%s가 독립 앱의 공통 UI와 폼을 연결한다',
    (ui, label, library, version) => {
      const files = new Map(original);
      const read = path => files.get(path).toString();
      const manifest = JSON.parse(read('package.json'));
      applyExtended({
        template,
        options: { ui, style: 'tailwind' },
        files,
        manifest,
        asset,
      });
      for (const pkg of [
        manifest,
        JSON.parse(read('vendor/ui/package.json')),
      ]) {
        expect(pkg.dependencies[library]).toBe(version);
        expect(pkg.dependencies).not.toHaveProperty(
          ui === 'base' ? 'antd' : '@base-ui/react'
        );
      }
      for (const name of ['Button', 'Input', 'Dialog']) {
        const component = read(`vendor/ui/src/${name}.tsx`);
        expect(component).toContain("'use client';");
        expect(component).toContain(`from '${library}`);
      }
      for (const name of ['index.ts', 'ConfirmDialog.tsx']) {
        const path = `vendor/ui/src/${name}`;
        expect(files.get(path)).toEqual(original.get(path));
      }
      expect(read('vendor/ui/src/ConfirmDialog.tsx')).toContain(
        'initialFocusRef={cancelRef}'
      );
      expect(read('jest.setup.ts')).not.toContain('HTMLDialogElement');
      expect(read('vendor/ui/src/Controls.spec.tsx')).toContain(
        'await waitFor(() => expect(input).toHaveFocus())'
      );
      expect(files.has('vendor/ui/src/Dialog.spec.tsx')).toBe(ui === 'antd');
      expect(read('README.md')).toContain(`## ${label} 구성`);
      expect(read('AGENTS.md')).toContain(label);
      expect(read('.agents/rules/infra/library-decisions.md')).toContain(label);
      expect(read('.agents/rules/code-style/styling.md')).toContain(label);
      const next = template === 'next';
      const entry = next
        ? 'src/shared/ui/provider/index.tsx'
        : 'src/app/main.tsx';
      const css = 'src/styles/globals.css';
      const form = next
        ? 'src/views/home/ui/ProjectNameForm.tsx'
        : 'src/features/member-edit/ui/MemberForm.tsx';
      const dialog = read('vendor/ui/src/Dialog.tsx');
      if (next) {
        expect(read('src/app/Page.spec.tsx')).toContain(
          'toHaveAccessibleDescription'
        );
      } else {
        expect(read('e2e/admin.e2e.ts')).toContain("press('Shift+Tab')");
        expect(read('src/shared/ui/data-list/ui/PageControls.tsx')).toContain(
          '[aria-modal="true"]'
        );
        expect(read('vite.config.ts')).toContain(`name: '${ui}'`);
        expect(read('vite.config.ts')).toContain("name: 'react'");
        expect(read('vite.config.ts')).toContain(
          ui === 'antd' ? '@rc-component' : 'floating-ui'
        );
      }
      if (ui === 'base') {
        expect(dialog).toContain('AlertDialog.Root');
        expect(dialog).toContain('initialFocus={initialFocusRef}');
        if (!next) {
          expect(read('e2e/admin.e2e.ts')).toContain(
            "page.getByRole('navigation')).toHaveCount(0)"
          );
          expect(read('e2e/admin.e2e.ts')).toContain('includeHidden: detail');
          expect(read('e2e/admin.e2e.ts')).toContain(
            "await expect(page.getByRole('alertdialog')).toHaveCount(0);"
          );
        }
        for (const path of [entry, css, form])
          expect(files.get(path)).toEqual(original.get(path));
      } else {
        expect(dialog).toContain('<Modal');
        expect(read('vendor/ui/src/Button.tsx')).toContain('htmlType={type}');
        expect(read('vendor/ui/src/Input.tsx')).toContain(
          'handle.current?.input'
        );
        expect(read(form)).toContain('useController({ control,');
        expect(read(css)).toMatch(
          /^@layer theme, base, antd, components, utilities;\n@import 'tailwindcss';/
        );
        expect(manifest.dependencies['@ant-design/cssinjs']).toBe('2.2.0');
        if (next) {
          expect(manifest.dependencies['@ant-design/nextjs-registry']).toBe(
            '1.3.0'
          );
          expect(read(entry)).toContain('<AntdRegistry layer>');
        } else {
          expect(manifest.dependencies).not.toHaveProperty(
            '@ant-design/nextjs-registry'
          );
          expect(read(entry)).toContain('<StyleProvider layer>');
          expect(read('src/features/post-edit/ui/PostForm.tsx')).toContain(
            '...register(name)'
          );
        }
      }
    }
  );

  test('원본 구조가 달라지면 잘못 연결된 UI를 생성하지 않는다', () => {
    const files = new Map(original);
    files.set(
      'vendor/ui/src/Button.tsx',
      Buffer.from('export default Button;')
    );
    expect(() =>
      applyExtended({
        template,
        options: { ui: 'base' },
        files,
        manifest: { dependencies: {} },
        asset,
      })
    ).toThrow('vendor/ui/src/Button.tsx');
  });
});

test('기본 스타일과 모바일 앱에는 웹 UI를 추가하지 않는다', () => {
  for (const [template, ui] of [
    ['mobile', 'antd'],
    ['next', undefined],
  ]) {
    const files = new Map();
    const manifest = { dependencies: {} };
    applyExtended({ template, options: { ui }, files, manifest, asset });
    expect(files.size).toBe(0);
    expect(manifest.dependencies).toEqual({});
  }
});
