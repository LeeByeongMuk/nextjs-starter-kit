export const boardFiles = {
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

/** 기본 템플릿에 선택 화면의 링크나 렌더러가 남지 않게 한다. */
export function detachBoard(template, files, manifest) {
  if (template === 'admin') return;
  delete manifest.dependencies['@json-render/core'];
  if (template === 'next') {
    delete manifest.dependencies['@json-render/react'];
    replace(files, 'src/views/notices/ui/Notices.tsx', [
      /      <Link\n        className="[^"]+"\n        href="\/board"[\s\S]*?      <\/Link>\n/,
    ]);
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
