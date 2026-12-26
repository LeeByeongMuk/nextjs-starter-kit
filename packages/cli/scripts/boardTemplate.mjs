export const boardFiles = {
  admin: [
    'src/app/api/board.ts',
    'src/app/api/index.ts',
    'src/app/api/index.spec.tsx',
    'src/app/api/session.ts',
    'src/app/routes.tsx',
    'src/entities/board/index.ts',
    'src/entities/board/model/draft.ts',
    'src/entities/board/model/workspace.ts',
    'src/entities/board/model/workspace.spec.tsx',
    'src/views/page-builder/api/board.ts',
    'src/views/page-builder/index.ts',
    'src/views/page-builder/lib/editorData.ts',
    'src/views/page-builder/model/useWorkspace.ts',
    'src/views/page-builder/ui/BoardBlocks.tsx',
    'src/views/page-builder/ui/BoardEditor.spec.tsx',
    'src/views/page-builder/ui/BoardEditor.tsx',
    'src/views/page-builder/ui/PageBuilderView.spec.tsx',
    'src/views/page-builder/ui/PageBuilderView.tsx',
    'src/widgets/admin-navigation/ui/AdminNavigation.tsx',
    'src/widgets/admin-navigation/ui/ResetSamples.tsx',
    'vite.config.ts',
  ],
  next: [
    'src/app/board/Board.spec.tsx',
    'src/app/board/page.tsx',
    'src/views/board/index.ts',
    'src/views/board/ui/BoardContent.tsx',
    'src/views/board/ui/BoardView.tsx',
    'src/views/notices/ui/Notices.tsx',
  ],
  mobile: [
    'src/app/_layout.tsx',
    'src/app/board.tsx',
    'src/app/index.tsx',
    'src/entities/notice/index.ts',
    'src/entities/notice/model/useBoard.ts',
    'src/views/board/index.ts',
    'src/views/board/ui/BoardView.tsx',
    'src/views/home/ui/HomeView.tsx',
    'tests/board.spec.tsx',
    'tests/read-board.mjs',
  ],
};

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
      [/^  \{ href: '\/live', .*\n/m]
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
