import { needsEffects, usesA2ui } from './surfaces.mjs';
import { addAdminChunks } from './webui.mjs';

export const effectsGuide =
  'Vite와 Webpack 앱은 `scripts/a2ui-zod.cjs`에서 SDK가 `ZodEffects`를 참조하기 전에 생성자가 있는지 확인합니다.';

export const viewFiles = [
  'index.ts',
  'model/form.ts',
  'model/messages.ts',
  'model/useSearchForm.ts',
  'ui/A2uiView.tsx',
  'ui/A2uiView.spec.tsx',
  'ui/catalog.tsx',
];

function replace(files, path, anchor, replacement) {
  const source = files.get(path).toString('utf8');
  const result = source.replace(anchor, replacement);
  if (result === source) {
    throw new Error(`A2UI를 연결할 위치를 확인해 주세요. ${path}`);
  }
  files.set(path, Buffer.from(result));
}

function append(files, path, block) {
  files.set(
    path,
    Buffer.from(files.get(path).toString().trimEnd() + '\n\n' + block + '\n')
  );
}

function addNextRoute(files, extension, options, sdk) {
  if (options.a2ui)
    files.set(
      'src/app/a2ui/page.tsx',
      Buffer.from(
        `export { A2uiView as default } from '@views/a2ui';

export const metadata = { title: 'A2UI 게시글 검색' };
`
      )
    );
  if (sdk)
    replace(
      files,
      'jest.config.ts',
      "  'rettime',",
      "  '@a2ui',\n  'rettime',"
    );
  const layout = 'src/app/layout.tsx';
  replace(
    files,
    layout,
    "import type { Metadata } from 'next';",
    "import type { Metadata } from 'next';\nimport Link from 'next/link';"
  );

  const routes = [
    ['', '홈'],
    ...Object.entries({
      a2ui: 'A2UI',
      assistant: '공지 초안',
      openui: 'OpenUI',
      live: '공지 알림',
    }).filter(([key]) => options[key]),
  ];
  const links = routes
    .map(([key, label]) =>
      extension
        ? `  <Link href="/${key}">${label}</Link>`
        : `  <Link
    href="/${key}"
    className="inline-flex min-h-11 items-center hover:underline"
  >
    ${label}
  </Link>`
    )
    .join('\n');
  const navigation = extension
    ? `<nav aria-label="주요 메뉴" className={styles.navigation}>
${links}
</nav>`
    : `<nav
  aria-label="주요 메뉴"
  className="mb-8 flex flex-wrap gap-x-5 text-sm font-semibold text-accent"
>
${links}
</nav>`;
  replace(
    files,
    layout,
    /^( *)<main\s+id="main-content"\s+tabIndex=\{-1\}\s+(className=(?:"[^"]+"|\{styles\.main\}))\s*>\n( *)\{children\}\n *<\/main>/m,
    (_, outer, className, inner) =>
      [
        outer + '<div ' + className + '>',
        navigation.replace(/^/gm, inner),
        inner + '<main id="main-content" tabIndex={-1}>',
        inner + '  {children}',
        inner + '</main>',
        outer + '</div>',
      ].join('\n')
  );
  if (extension) {
    append(
      files,
      `src/app/layout.module.${extension}`,
      `.navigation {
  display: flex;
  flex-wrap: wrap;
  column-gap: 1.25rem;
  margin-bottom: 2rem;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--accent);
}

.navigation a {
  display: inline-flex;
  min-height: 2.75rem;
  align-items: center;
}

.navigation a:hover {
  text-decoration: underline;
}`
    );
  }
}

function adaptEffects(files, asset, template) {
  files.set('scripts/a2ui-zod.cjs', asset('a2ui/zod.cjs'));
  if (template === 'next') {
    replace(
      files,
      'next.config.js',
      '  reactStrictMode: true,',
      `  reactStrictMode: true,
  webpack(config) {
    config.module.rules.push({
      test: require('./scripts/a2ui-zod.cjs').files,
      enforce: 'pre',
      loader: require.resolve('./scripts/a2ui-zod.cjs'),
    });
    return config;
  },`
    );
    return;
  }
  const vite = 'vite.config.ts';
  // SDK를 단독 묶음으로 분리하면 같은 화면의 Zod 모듈과 순환 참조가 생긴다.
  addAdminChunks(files, [['zod', 'zod']]);
  replace(
    files,
    vite,
    "import { resolve } from 'node:path';",
    "import { createRequire } from 'node:module';\nimport { resolve } from 'node:path';"
  );
  replace(
    files,
    vite,
    'async function attachApi',
    `const adaptEffects: { (source: string): string; files: RegExp } = createRequire(
  import.meta.url
)('./scripts/a2ui-zod.cjs');

async function attachApi`
  );
  replace(
    files,
    vite,
    '      react(),',
    `      react(),
      {
        name: 'a2ui-zod4',
        enforce: 'pre',
        transform(source, id) {
          if (adaptEffects.files.test(id)) return adaptEffects(source);
        },
      },`
  );
}

function controlAntInput(files) {
  const path = 'src/views/a2ui/ui/catalog.tsx';
  replace(
    files,
    path,
    "import { useFormContext } from 'react-hook-form';",
    "import { useController, useFormContext } from 'react-hook-form';"
  );
  replace(files, path, '      register,', '      control,\n      register,');
  replace(
    files,
    path,
    '    const search = handleSubmit(',
    `    const { field: keyword } = useController({ control, name: 'keyword' });
    const search = handleSubmit(`
  );
  replace(files, path, "{...register('keyword')}", '{...keyword}');
}

function addAdminRoute(files, extension) {
  replace(
    files,
    'src/app/routes.tsx',
    "      { path: '*', Component: NotFound },",
    `      {
        path: 'a2ui',
        lazy: async () => ({
          Component: (await import('@views/a2ui')).A2uiView,
        }),
      },
      { path: '*', Component: NotFound },`
  );
  const menu = 'src/widgets/admin-navigation/ui/AdminNavigation';
  replace(
    files,
    menu + '.tsx',
    /import \{ FileText, (LayoutPanelTop, )?PanelsTopLeft, Users \} from 'lucide-react';/,
    (_, board) =>
      board
        ? "import {\n  FileText,\n  LayoutPanelTop,\n  PanelsTopLeft,\n  Search,\n  Users,\n} from 'lucide-react';"
        : "import { FileText, PanelsTopLeft, Search, Users } from 'lucide-react';"
  );
  replace(
    files,
    menu + '.tsx',
    "  { to: '/posts', label: '게시글 관리', Icon: FileText },",
    `  { to: '/posts', label: '게시글 관리', Icon: FileText },
  { to: '/a2ui', label: 'A2UI', Icon: Search },`
  );
  if (extension) {
    append(
      files,
      `${menu}.module.${extension}`,
      `@media (width < 40rem) {
  .link {
    padding-inline: 0.25rem;
  }

  .link svg {
    display: none;
  }
}`
    );
  } else {
    replace(
      files,
      menu + '.tsx',
      'gap-2.5 rounded-md px-3 text-sm',
      'gap-2.5 rounded-md px-1 text-sm sm:px-3'
    );
    replace(
      files,
      menu + '.tsx',
      '<Icon size={18} aria-hidden />',
      '<Icon size={18} aria-hidden className="hidden sm:block" />'
    );
  }
}

/** 허용한 A2UI 메시지만 처리하는 로컬 게시글 검색 화면을 추가한다. */
export function applyA2ui({
  template,
  options,
  files,
  manifest,
  asset,
  addModules,
}) {
  if (template === 'mobile') return;
  const sdk = usesA2ui(options);
  if (!sdk && !options.live) return;
  if (sdk) {
    if (needsEffects(template, options)) adaptEffects(files, asset, template);
    manifest.dependencies['@a2ui/react'] = '0.17.2';
    manifest.dependencies['@a2ui/web_core'] = '0.19.0';
  }
  const extension =
    options.style === 'tailwind'
      ? null
      : options.style === 'scss'
        ? 'scss'
        : 'css';
  if (template === 'next') addNextRoute(files, extension, options, sdk);
  if (!options.a2ui) {
    if (needsEffects(template, options))
      append(files, 'README.md', effectsGuide);
    return;
  }
  for (const name of viewFiles) {
    files.set(`src/views/a2ui/${name}`, asset(`a2ui/views/${name}`));
  }

  if (options.ui === 'antd') controlAntInput(files);
  if (extension) {
    addModules(
      'a2ui',
      files,
      name => asset(name.slice('styles/'.length)),
      extension
    );
  }
  if (template === 'admin') addAdminRoute(files, extension);

  append(
    files,
    'README.md',
    `## A2UI 게시글 검색

메뉴에서 **A2UI**를 열거나 \`/a2ui\`로 이동하세요. 제목에 ‘배포’를 입력하고 분류에서 ‘개발’을 선택한 뒤 검색하면 글 한 건이 남습니다. 표 아래에서 **A2UI 메시지와 이벤트 보기**를 펼치면 처음 화면을 만든 JSON과 최근 검색 이벤트, 응답을 확인할 수 있습니다. 예시 데이터와 검색어는 브라우저에서만 처리하며 별도 모델이나 API 키가 필요하지 않습니다.

- \`src/views/a2ui/model/messages.ts\`에서 A2UI 1.0 메시지와 예시 게시글, 검색 응답을 정의합니다.
- \`src/views/a2ui/ui/catalog.tsx\`의 검색 카드와 결과 표는 등록한 컴포넌트만 렌더링합니다. 허용 목록을 확장할 때는 메시지와 이벤트 스키마, \`A2uiView.spec.tsx\`의 거부 테스트도 함께 수정하세요.
- ${effectsGuide} [SDK 호환 문제](https://github.com/a2ui-project/a2ui/issues/4941)가 해결될 때까지 자동 바인딩과 \`formatNumber\` 같은 카탈로그 함수를 사용하지 마세요.`
  );
  append(
    files,
    'AGENTS.md',
    `## A2UI

\`src/views/a2ui\`는 브라우저 안에서 예시 게시글을 검색합니다. 입력 메시지와 이벤트를 검증한 뒤 등록된 카드와 표만 표시합니다. 임의 HTML, URL, 함수 실행을 허용하지 않습니다. SDK 버전을 바꿀 때는 Zod 호환성과 검색 후 표 갱신을 확인합니다.`
  );
}
