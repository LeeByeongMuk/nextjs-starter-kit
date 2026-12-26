import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

import { assembleTemplate } from '../../scripts/assembleTemplate.mjs';
import { applyStyles } from './styles.mjs';

const asset = name =>
  readFileSync(
    join(import.meta.dirname, '../../template-assets/variants', name)
  );

describe.each(['next', 'admin'])('%s 스타일 선택', template => {
  let original;
  beforeAll(() => {
    const { files } = assembleTemplate(template);
    original = new Map(
      Object.entries(files).map(([path, body]) => [
        path,
        Buffer.from(body, 'base64'),
      ])
    );
  }, 30000);

  function project(style) {
    const files = new Map(original);
    const manifest = JSON.parse(files.get('package.json'));
    return { template, files, manifest, options: { style, ui: 'kit' }, asset };
  }

  test('기본 프로젝트는 원본을 그대로 사용한다', () => {
    const input = project('tailwind');
    applyStyles(input);
    expect(input.files).toEqual(original);
    expect(input.manifest).toEqual(JSON.parse(original.get('package.json')));
  });

  test.each([
    ['css-modules', 'css'],
    ['scss', 'scss'],
  ])(
    '%s로 모든 화면과 UI 패키지의 클래스와 문서를 연결한다',
    (style, extension) => {
      const input = project(style);
      applyStyles(input);
      const { files, manifest } = input;
      const read = path => files.get(path).toString();
      expect(files.has('postcss.config.js')).toBe(false);
      expect(JSON.stringify(manifest)).not.toMatch(/tailwindcss|postcss/);
      expect(manifest.devDependencies.sass).toBe(
        style === 'scss' ? '1.109.0' : undefined
      );
      expect(files.get('package-lock.json')).toBe(
        original.get('package-lock.json')
      );
      expect(read('src/styles/globals.css')).toContain(
        '@frontend-kit/ui/styles.css'
      );
      expect(read('vendor/ui/src/styles.css')).toContain(
        '@frontend-kit/tokens/styles.css'
      );
      expect(read('vendor/ui/src/styles.css')).toContain(
        'prefers-reduced-motion'
      );
      expect(read('vendor/tokens/src/styles.css')).toContain(
        'prefers-color-scheme: dark'
      );
      expect(read('.agents/rules/infra/library-decisions.md')).toContain(
        template === 'next' ? '모듈 스타일을' : 'Modules와 공용 UI'
      );
      expect(read('.agents/rules/code-style/styling.md')).toContain(
        `.module.${extension}`
      );
      for (const [path, body] of files) {
        const content = body.toString();
        if (/\.(css|scss|md|tsx)$/.test(path)) {
          expect(content).not.toMatch(/tailwind|@theme|@plugin|@source|--tw-/i);
        }
        if (!path.endsWith('.tsx') || !content.includes('className=')) continue;
        const module = path.replace(/\.tsx$/, `.module.${extension}`);
        expect(content).toContain(
          `import styles from './${basename(module)}';`
        );
        expect(content).not.toMatch(
          /className="|(?:sm|md|lg):|(?:bg|text|border)-(?:ink|accent|muted|danger|surface|line)/
        );
        const css = read(module);
        const names = new Set(
          [...css.matchAll(/\.([a-zA-Z]\w*)/g)].map(match => match[1])
        );
        for (const [, key] of content.matchAll(/\bstyles\.(\w+)/g)) {
          expect(names).toContain(key);
        }
      }
      const view =
        template === 'next'
          ? 'src/views/home/ui/HomeView'
          : 'src/shared/ui/data-list/ui/DataList';
      expect(read(`${view}.module.${extension}`)).toContain(
        extension === 'scss'
          ? '@media (min-width: $small)'
          : '@media (min-width: 40rem)'
      );
      expect(read('vendor/ui/src/Button.tsx')).toContain(
        'primary: styles.primary'
      );
      expect(read('vendor/ui/src/Toaster.tsx')).toContain(
        'toast: styles.toast'
      );
      if (template === 'admin') {
        expect(read('jest.config.mjs')).toContain(
          "module\\\\.(css|scss)$': '<rootDir>/jest.styles.js'"
        );
        expect(files.has('jest.styles.js')).toBe(true);
        expect(read(view + '.tsx')).toContain(
          'hideOnMobile ? styles.secondary'
        );
      }
    }
  );

  test('대상 클래스가 바뀌면 연결되지 않은 스타일 생성을 중단한다', () => {
    const input = project('css-modules');
    input.files.set('vendor/ui/src/Input.tsx', Buffer.from('<input />'));
    expect(() => applyStyles(input)).toThrow('vendor/ui/src/Input');
  });
});
