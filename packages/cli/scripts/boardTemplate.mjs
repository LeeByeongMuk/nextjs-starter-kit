function replace(files, path, ...rules) {
  let code = files.get(path).toString();
  for (const [from, to = ''] of rules) {
    const next = code.replace(from, to);
    if (next === code)
      throw new Error(`공지 홈의 연결 위치를 확인하세요. ${path}`);
    code = next;
  }
  files.set(path, Buffer.from(code));
}

function detachBuilder(files, manifest) {
  delete manifest.dependencies['@puckeditor/core'];
  replace(files, 'jest.config.mjs', [
    /    \/\/ Node 24에서도 .*\n    '\^@dnd-kit\/.*\n/,
  ]);
  replace(
    files,
    'src/app/api/index.ts',
    ['import { BoardFeedSchema }', 'import { BoardFeedSchema, defaultBoard }'],
    ["import { createBoardApi } from './board';\n"],
    ['  const board = createBoardApi();\n'],
    ['...board.published,', '...defaultBoard,'],
    [/    if \(path === '\/api\/board\/editor'\)\n      return board\.edit.*\n/]
  );
  replace(
    files,
    'src/app/api/index.spec.tsx',
    ["import { BoardWorkspaceSchema } from '@entities/board';\n"],
    [/it\('편집·이력은 [\s\S]*?(?=it\('공지 홈에는)/]
  );
  replace(
    files,
    'src/app/api/session.ts',
    [
      /      return current\.role;\n    }\n\n    function requireAdmin\(\) \{\n.*\n/,
    ],
    ['{ handle, requireAdmin, requireLogin }', '{ handle, requireLogin }']
  );
  replace(
    files,
    'src/app/routes.tsx',
    [
      "import { BoardDraftContext, createBoardDraft } from '@entities/board';\n",
    ],
    [/function createDrafts\(\) \{[\s\S]*?\n\}\n\n/],
    ['useState(createDrafts)', 'useState(createPostDraft)'],
    ['value={draft.post}', 'value={draft}'],
    [
      /          <BoardDraftContext value=\{draft.board\}>[\s\S]*?<\/BoardDraftContext>/,
      '          <Layout />',
    ],
    [/      \{\n        path: 'board',[\s\S]*?\n      \},\n/]
  );
  replace(
    files,
    'src/widgets/admin-navigation/ui/AdminNavigation.tsx',
    ['LayoutPanelTop, '],
    [/^  \{ to: '\/board', .*\n/m]
  );
  replace(
    files,
    'src/widgets/admin-navigation/ui/ResetSamples.tsx',
    ["      removeCollection('board');\n"],
    ['회원, 게시글, 공지 홈이', '회원과 게시글이']
  );
  replace(files, 'vite.config.ts', [
    /    build: \{\n      outDir: (.*?),\n      rolldownOptions:[\s\S]*?\n    \},\n/,
    '    build: { outDir: $1 },\n',
  ]);
}

/** 기본 템플릿에 선택 화면의 링크나 렌더러가 남지 않게 한다. */
export function detachBoard(template, files, manifest) {
  if (template === 'admin') return detachBuilder(files, manifest);
  delete manifest.dependencies['@json-render/core'];
  if (template === 'next') {
    delete manifest.dependencies['@json-render/react'];
    replace(
      files,
      'src/views/notices/ui/Notices.tsx',
      [/^  \{ href: '\/board', .*\n/m],
      [/^  \{ href: '\/live', .*\n/m],
      [/const entryLinks = \[\n  (\{.*\}),\n\];/, 'const entryLinks = [$1];']
    );
    return;
  }
  delete manifest.dependencies['@json-render/react-native'];
  replace(files, 'src/app/index.tsx', [/      onBoard=.*\n/]);
  replace(files, 'src/app/_layout.tsx', [
    /          <Stack.Screen\n            name="board"[\s\S]*?          \/>\n/,
  ]);
  replace(files, 'src/entities/notice/index.ts', [
    /^export \{ useBoard \} .*\n/m,
  ]);
  replace(
    files,
    'src/views/home/ui/HomeView.tsx',
    ['  onBoard: () => void;\n'],
    [
      '{\n  onPreview,\n  onNotices,\n  onBoard,\n}',
      '{ onPreview, onNotices }',
    ],
    [
      /            <Button variant="quiet" onPress=\{onBoard\}>[\s\S]*?            <\/Button>\n/,
    ]
  );
}
