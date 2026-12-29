import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { assembleTemplate } from '../../scripts/assembleTemplate.mjs';
import { applyA2ui } from './a2ui.mjs';

const views = join(
  import.meta.dirname,
  '../../../../apps/playground/src/views/a2ui'
);
const assets = join(import.meta.dirname, '../../template-assets/variants');

function asset(name) {
  if (name.startsWith('a2ui/views/')) {
    return readFileSync(join(views, name.slice('a2ui/views/'.length)));
  }
  return readFileSync(join(assets, name));
}

const snapshots = new Map();
beforeAll(() => {
  for (const template of ['next', 'admin']) {
    const snapshot = assembleTemplate(template);
    snapshots.set(
      template,
      new Map(
        Object.entries(snapshot.files).map(([path, data]) => [
          path,
          Buffer.from(data, 'base64'),
        ])
      )
    );
  }
}, 60000);

function project(template) {
  const files = new Map(snapshots.get(template));
  const manifest = JSON.parse(files.get('package.json'));
  files.delete('package.json');
  files.delete('package-lock.json');
  return {
    template,
    files,
    manifest,
    asset,
    options: { a2ui: true, style: 'tailwind' },
    read: path => files.get(path)?.toString(),
  };
}

test.each(['next', 'admin'])(
  '%s에서 A2UI를 선택하지 않으면 의존성과 파일을 그대로 둔다',
  template => {
    const app = project(template);
    app.options.a2ui = false;
    applyA2ui(app);
    const snapshot = snapshots.get(template);
    expect(app.manifest).toEqual(JSON.parse(snapshot.get('package.json')));
    expect(app.files.size).toBe(snapshot.size - 2);
    for (const [path, bytes] of app.files)
      expect(bytes).toBe(snapshot.get(path));
  }
);

test.each(['next', 'admin'])(
  '%s에 Playground와 같은 카탈로그·메시지·테스트·실행 안내를 연결한다',
  template => {
    const app = project(template);
    applyA2ui(app);
    expect(app.manifest.dependencies).toMatchObject({
      '@a2ui/react': '0.17.2',
      '@a2ui/web_core': '0.19.0',
    });
    for (const file of [
      'ui/A2uiView.tsx',
      'ui/catalog.tsx',
      'model/messages.ts',
      'ui/A2uiView.spec.tsx',
    ]) {
      expect(app.read('src/views/a2ui/' + file)).toBe(
        asset('a2ui/views/' + file).toString()
      );
    }
    expect(app.read('README.md')).toContain('/a2ui');
    expect(app.read('AGENTS.md')).toContain('src/views/a2ui');
    if (template === 'next') {
      expect(app.read('src/app/a2ui/page.tsx')).toContain("from '@views/a2ui'");
      const layout = app.read('src/app/layout.tsx');
      expect(layout).toContain('href="/a2ui"');
      expect(layout).toContain('href="#main-content"');
      expect(layout).toMatch(
        /<\/nav>\s+<main id="main-content" tabIndex=\{-1\}>\s+\{children\}\s+<\/main>/
      );
      expect(app.read('jest.config.ts')).toContain("'@a2ui'");
    } else {
      expect(app.read('src/app/routes.tsx')).toContain("import('@views/a2ui')");
      expect(
        app.read('src/widgets/admin-navigation/ui/AdminNavigation.tsx')
      ).toContain("to: '/a2ui'");
    }
  }
);

test.each([
  ['next', 'css'],
  ['admin', 'scss'],
])('%s의 %s 변환에 같은 컴포넌트의 스타일을 제공한다', (template, style) => {
  const app = project(template);
  app.options.style = style;
  const sheet =
    template === 'next'
      ? 'src/app/layout'
      : 'src/widgets/admin-navigation/ui/AdminNavigation';
  const name = sheet + '.module.' + style;
  app.files.set(name, Buffer.from('.base {}'));
  const groups = [];
  applyA2ui({
    ...app,
    addModules(group, files, load, extension) {
      groups.push([group, extension]);
      const bindings = JSON.parse(load('styles/a2ui/bindings.json'));
      for (const [component, selectors] of Object.entries(bindings)) {
        const source = files.get('src/' + component + '.tsx').toString();
        const css = load(
          'styles/a2ui/' + component.split('/').at(-1) + '.module.css'
        ).toString();
        if (selectors.select) {
          const select = css.match(/\.select \{([^}]+)\}/)?.[1];
          expect(select).toContain('background-color: var(--surface)');
          expect(select).not.toContain('background:');
          expect(select).toContain('0.5rem 2rem 0.5rem 0.75rem');
        }
        for (const [key, tokens] of Object.entries(selectors)) {
          expect(source).toContain(`className="${tokens}"`);
          expect(css).toContain('.' + key);
        }
      }
    },
  });
  expect(groups).toEqual([['a2ui', style]]);
  expect(app.read(name)).toContain(
    template === 'next' ? '.navigation' : '.link svg'
  );
});

test('앱 경로가 바뀌면 불완전한 라우트를 생성하지 않는다', () => {
  const app = project('admin');
  app.files.set('src/app/routes.tsx', Buffer.from(''));
  expect(() => applyA2ui(app)).toThrow('src/app/routes.tsx');
});

test('모바일에서는 웹 렌더러를 설치하지 않는다', () => {
  expect(() =>
    applyA2ui({ template: 'mobile', options: { a2ui: true } })
  ).not.toThrow();
});

test('MUI 공급자가 추가된 깊이로 Next 메뉴와 본문 들여쓰기를 유지한다', () => {
  const app = project('next');
  const path = 'src/app/layout.tsx';
  const indent = ' '.repeat(16);
  app.files.set(
    path,
    Buffer.from(
      app.read(path).replace(/^ +\{children\}$/m, indent + '{children}')
    )
  );
  app.options.ui = 'mui';
  applyA2ui(app);
  expect(app.read(path)).toContain(
    `${indent}<nav\n${indent}  aria-label="주요 메뉴"`
  );
  expect(app.read(path)).toContain(
    `${indent}</nav>\n${indent}<main id="main-content" tabIndex={-1}>\n${indent}  {children}`
  );
});

test.each(['next', 'admin'])(
  '%s에서 Ant Design 검색어만 제어 입력으로 연결한다',
  template => {
    const app = project(template);
    app.options.ui = 'antd';
    applyA2ui(app);
    const catalog = app.read('src/views/a2ui/ui/catalog.tsx');
    expect(catalog).toContain("useController({ control, name: 'keyword' })");
    expect(catalog).toContain('{...keyword}');
    expect(catalog).not.toContain("register('keyword')");
    expect(catalog).toContain("register('category')");
  }
);
