export const noticeFiles = {
  next: [
    'src/app/notices/Notices.spec.tsx',
    'src/app/notices/[id]/not-found.tsx',
    'src/app/notices/[id]/page.tsx',
    'src/app/notices/page.tsx',
    'src/views/notices/api/notices.ts',
    'src/views/notices/index.ts',
    'src/views/notices/ui/Notices.tsx',
    'src/views/notices/ui/RetryNotice.tsx',
  ],
  mobile: [
    'src/app/notices/[id].tsx',
    'src/app/notices/index.tsx',
    'src/entities/notice/api/noticeService.ts',
    'src/entities/notice/index.ts',
    'src/entities/notice/lib/formatNoticeDate.ts',
    'src/entities/notice/model/useNotice.ts',
    'src/entities/notice/ui/NoticeFeedback.tsx',
    'src/entities/notice/ui/NoticeRow.tsx',
    'src/views/notice-detail/index.ts',
    'src/views/notice-detail/ui/NoticeDetailView.tsx',
    'src/views/notice-list/index.ts',
    'src/views/notice-list/ui/NoticeListView.tsx',
    'tests/notices.spec.tsx',
    'tests/read-notice.mjs',
  ],
};

export function noticeApiEntry({ template, options }) {
  if (template === 'admin') return 'src/app/api/index.ts';
  if (template === 'next' && (options.notices || options.live))
    return 'src/shared/lib/api.ts';
}

function edit(files, path, ...changes) {
  let source = files.get(path).toString();
  for (const [from, to] of changes) {
    const updated = source.replace(from, to);
    if (updated === source)
      throw new Error(`공지 화면의 연결 위치를 확인하세요. ${path}`);
    source = updated;
  }
  files.set(path, Buffer.from(source));
}

function removeMobileLinks(files) {
  edit(files, 'src/app/index.tsx', [
    /  return \(\n    <HomeView[\s\S]*?onNotices=[\s\S]*?\n  \);/,
    "  return <HomeView onPreview={() => router.navigate('/preview')} />;",
  ]);
  edit(files, 'src/app/_layout.tsx', [
    /          <Stack.Screen\n            name="notices\/(?:index|\[id\])"[\s\S]*?          \/>\n/g,
    '',
  ]);
  edit(
    files,
    'src/views/home/ui/HomeView.tsx',
    ['{ Button, Toast, usePalette }', '{ Toast, usePalette }'],
    ['  onNotices: () => void;\n', ''],
    ['{ onPreview, onNotices }', '{ onPreview }'],
    [
      /          <View style=\{styles\.navigation\}>\n([\s\S]*?)\n            <Button variant="quiet" onPress=\{onNotices\}>[\s\S]*?          <\/View>/,
      (_, icon) => icon.replace(/^  /gm, ''),
    ],
    [/  navigation: \{[\s\S]*?\n  \},\n/, ''],
    ['borderRadius: 12 },', 'borderRadius: 12, marginBottom: 8 },']
  );
}

function removeScreens(template, files, keepContract) {
  for (const name of noticeFiles[template]) files.delete(name);
  if (!keepContract) {
    files.delete('vendor/core/src/notices.ts');
    const path = 'vendor/core/package.json';
    const core = JSON.parse(files.get(path));
    delete core.exports['./notices'];
    files.set(path, Buffer.from(JSON.stringify(core, null, 2) + '\n'));
  }
  if (template === 'mobile') removeMobileLinks(files);
  else
    files.set(
      'src/app/page.tsx',
      Buffer.from("export { HomeView as default } from '@views/home';\n")
    );
}

function guide(template, options) {
  if (template === 'next')
    return 'Admin을 API 모드로 실행하고 이 앱의 `.env.local`에 `APP_API_URL=http://127.0.0.1:5173`을 지정하세요. 서버를 다시 시작한 뒤 홈에서 **공지사항**을 열거나 `/notices`에 접속하세요. Next 서버만 이 주소를 읽습니다.';
  const android = options.platforms.includes('android')
    ? ' Android에서 로컬 서버를 사용하려면 연결한 기기에서 `adb reverse tcp:5173 tcp:5173`으로 포트를 연결하세요.'
    : '';
  return (
    'Admin을 API 모드로 실행하고 이 앱의 `.env.local`에 `EXPO_PUBLIC_NOTICE_API_URL=http://127.0.0.1:5173`을 지정하세요. 앱을 다시 로드한 뒤 홈에서 **공지사항**을 누르세요.' +
    android +
    ' 주소는 앱에 공개되므로 비밀번호와 토큰을 포함하지 마세요.'
  );
}

/** Admin은 공개 API를 제공하고 두 클라이언트는 선택한 경우에만 화면을 포함한다. */
export function applyNotices({ template, options, files }) {
  if (template === 'admin') return;
  const contract = 'vendor/core/src/notices.ts';
  if (!options.notices) {
    if (options.live && !files.get(contract)?.length)
      throw new Error(`공지 알림 계약을 확인하세요. ${contract}`);
    if (files.has(contract)) removeScreens(template, files, options.live);
    return;
  }
  for (const path of [contract, ...noticeFiles[template]]) {
    if (!files.get(path)?.length)
      throw new Error(`공지 템플릿에 필요한 파일을 확인하세요. ${path}`);
  }
  const lines = [
    files.get('README.md').toString().trimEnd(),
    '## 공지사항',
    guide(template, options),
    'Admin 터미널에 표시된 포트가 다르면 주소의 포트도 바꾸세요. 서버에서 분류가 **공지**이고 상태가 **게시 중**인 글만 로그인 없이 조회합니다. 응답 형식은 `vendor/core/src/notices.ts`에서 검증합니다.',
  ];
  if (template === 'mobile')
    lines.push(
      '첫 페이지와 상세 조회를 터미널에서도 확인할 수 있습니다. `EXPO_PUBLIC_NOTICE_API_URL=http://127.0.0.1:5173 node tests/read-notice.mjs 1`에서 마지막 인자는 확인할 글의 ID입니다.'
    );
  files.set('README.md', Buffer.from(lines.join('\n\n') + '\n'));
}
