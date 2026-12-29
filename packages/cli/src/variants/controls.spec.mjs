import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { assembleTemplate } from '../../scripts/assembleTemplate.mjs';
import { applyControls } from './controls.mjs';
import { applyStyles } from './styles.mjs';

const asset = path =>
  readFileSync(
    join(import.meta.dirname, '../../template-assets/variants', path)
  );

describe.each(['next', 'admin'])('%s HTML 컨트롤', template => {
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

  test.each(['tailwind', 'css-modules', 'scss'])(
    '%s에서 공용 패키지 없이 폼과 알림을 연결한다',
    style => {
      const files = new Map(source);
      const read = path => files.get(path).toString();
      const manifest = JSON.parse(read('package.json'));
      const context = {
        template,
        files,
        manifest,
        options: { style, ui: 'none' },
        asset,
      };
      applyStyles(context);
      files.set(
        'src/shared/ui/a2ui/Field.tsx',
        Buffer.from(`import { Button, Input, ValidationError } from '@frontend-kit/ui';
import { validate } from '@shared/lib/validate';
import { useId } from 'react';
`)
      );
      const original = JSON.parse(read('vendor/ui/package.json'));
      applyControls(context);
      expect(files.get('package-lock.json')).toBe(
        source.get('package-lock.json')
      );
      expect(manifest.dependencies['@frontend-kit/ui']).toBeUndefined();
      expect(manifest.dependencies['@frontend-kit/tokens']).toBe(
        'file:vendor/tokens'
      );
      expect(manifest.dependencies.sonner).toBe(original.dependencies.sonner);
      expect(
        [...files.keys()].filter(path => path.startsWith('vendor/ui/'))
      ).toEqual([]);
      const references = [...files]
        .filter(
          ([path, bytes]) =>
            /\.(?:md|mjs|js|tsx?|s?css)$/.test(path) &&
            /@frontend-kit\/ui(?!-native)|vendor\/ui\//.test(bytes.toString())
        )
        .map(([path]) => path);
      expect(references).toEqual([]);
      expect(read('src/shared/ui/a2ui/Field.tsx'))
        .toBe(`import { validate } from '@shared/lib/validate';
import { Button, Input, ValidationError } from '@shared/ui/controls';
import { useId } from 'react';
`);
      expect(read('src/shared/ui/controls/Button.tsx')).toContain('<button');
      expect(read('src/shared/ui/controls/Input.tsx')).toContain('<input');
      expect(read('src/shared/ui/controls/Dialog.tsx')).toContain('<dialog');
      expect(read('src/shared/ui/controls/toast.ts')).toContain(
        "from 'sonner'"
      );
      expect(read('src/styles/globals.css')).toContain(
        "'../shared/ui/controls/styles.css'"
      );
      expect(read('vendor/eslint-config/react.mjs')).toContain(
        '@frontend-kit/ui-native'
      );
      expect(read('jest.setup.ts')).toContain("from '@shared/ui/controls'");
      expect(
        read(template === 'next' ? 'jest.config.ts' : 'jest.config.mjs')
      ).toContain("[resolve(appRoot, 'src')]");
      expect(read('README.md')).toContain('src/shared/ui/controls');
      if (style !== 'tailwind') {
        const extension = style === 'scss' ? 'scss' : 'css';
        const sheet = `Input.module.${extension}`;
        expect(files.has(`src/shared/ui/controls/${sheet}`)).toBe(true);
        expect(read('src/shared/ui/controls/Input.tsx')).toContain(
          `./${sheet}`
        );
      }
    }
  );
});

test.each([
  ['mobile', 'none'],
  ['next', 'kit'],
  ['admin', 'mui'],
])('%s의 %s 선택은 유지한다', (template, ui) => {
  const files = new Map();
  const manifest = {};
  applyControls({ template, files, manifest, options: { ui } });
  expect(files.size).toBe(0);
  expect(manifest).toEqual({});
});
