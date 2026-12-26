import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import { palette } from '@frontend-kit/tokens';
import { parse } from 'postcss';

const require = createRequire(import.meta.url);
const stylesheet = parse(
  readFileSync(require.resolve('@frontend-kit/tokens/styles.css'), 'utf8')
);

test('라이트·다크 모드가 같은 색상 키를 제공한다', () => {
  expect(Object.keys(palette.dark).sort()).toEqual(
    Object.keys(palette.light).sort()
  );
});

test('기본 테마와 OS 다크 테마의 CSS 변수가 네이티브 색상과 일치한다', () => {
  const themes: Record<string, string>[] = [];
  stylesheet.walkRules(':root', rule => {
    const parent = rule.parent;
    if (themes.length === 0) {
      expect(parent?.type).toBe('root');
    } else {
      expect(parent).toMatchObject({
        name: 'media',
        params: '(prefers-color-scheme: dark)',
      });
    }
    const declarations: Record<string, string> = {};
    rule.walkDecls(({ prop, value }) => {
      declarations[prop] = value;
    });
    themes.push(declarations);
  });

  const expected = Object.entries(palette).map(([scheme, colors]) => {
    const variables: Record<string, string> = { 'color-scheme': scheme };
    for (const [key, value] of Object.entries(colors)) {
      const name = key.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);
      variables[`--${name}`] = value;
    }
    return variables;
  });
  expect(themes).toEqual(expected);
});
