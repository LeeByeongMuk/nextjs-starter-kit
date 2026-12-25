import { randomUUID } from 'node:crypto';

import { expect, type Page, test as base } from 'playwright/test';
import { preview } from 'vite';

interface Site {
  url: string;
  login: (page: Page) => Promise<void>;
}

async function serve(
  mode: 'api' | 'production',
  runTest: (site: Site) => Promise<void>
) {
  const password = randomUUID();
  const previous = process.env.ADMIN_PASSWORD;
  let server;
  try {
    if (mode === 'api') process.env.ADMIN_PASSWORD = password;
    server = await preview({
      mode,
      preview: { host: '127.0.0.1', port: 0, strictPort: true },
    });
  } finally {
    if (previous === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = previous;
  }
  try {
    const address = server.httpServer.address();
    if (!address || typeof address === 'string')
      throw new Error('서버 주소를 확인할 수 없습니다.');
    await runTest({
      url: 'http://127.0.0.1:' + address.port,
      async login(page) {
        await page.getByLabel('비밀번호', { exact: true }).fill(password);
        await page.getByRole('button', { name: '로그인', exact: true }).click();
        await expect(
          page.getByRole('navigation', { name: '관리 메뉴' })
        ).toBeVisible();
      },
    });
  } finally {
    await server.close();
  }
}

const test = base.extend<{ api: Site; local: Site }>({
  api: async ({}, use) => serve('api', use),
  local: async ({}, use) => serve('production', use),
});

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

async function signOut(page: Page) {
  await button(page, '로그아웃').click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: '로그아웃' })
    .click();
}

test('기본 모드는 로그인과 API 요청 없이 편집·새로고침·초기화를 지원한다', async ({
  page,
  local,
}) => {
  const requests: string[] = [];
  page.on('request', request => requests.push(new URL(request.url()).pathname));
  await page.goto(local.url + '/members?page=2');
  const row = page.locator('#member-9');
  await row.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(row).toBeFocused();
  await row.click();
  await page.getByLabel('이름', { exact: true }).fill('로컬 변경');
  await button(page, '저장').click();
  await expect(row).toContainText('로컬 변경');
  await page.reload();
  await expect(row).toContainText('로컬 변경');
  await button(page, '예제 초기화').click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: '초기화' })
    .click();
  await expect(page).toHaveURL(local.url + '/members');
  await button(page, '2페이지').click();
  await expect(row).toContainText('강민서');
  expect(
    requests.some(
      path => path.startsWith('/api/') || path.includes('session-access-')
    )
  ).toBe(false);
});

test('인라인 코드의 닫힌 구간과 이스케이프된 백틱을 구분한다', async ({
  page,
  local,
}) => {
  await page.goto(local.url + '/posts/new');
  const editor = page.getByLabel('본문', { exact: true });
  for (const [text, selected, codes] of [
    ['`GET`요청`PUT`', '요청', ['GET', '요청', 'PUT']],
    ['`GET`요청', '요청', ['GET', '요청']],
    ['```a`b``c```\nx\ny', 'x\ny', ['a`b``c', 'x y']],
    ['\\`foo', 'foo', ['foo']],
    ['`a` `b` `c`', '`a` `b', ['`a` `b', 'c']],
    ['`a\\` `b`', 'b', ['a\\', 'b']],
    ['`a\\`b` foo', 'foo', ['a\\', 'foo']],
    ['`C:\\`경로', '경로', ['C:\\', '경로']],
  ] as const) {
    await editor.fill(text);
    await editor.evaluate((node: HTMLTextAreaElement, range: string) => {
      const start = node.value.indexOf(range);
      node.setSelectionRange(start, start + range.length);
    }, selected);
    await button(page, '인라인 코드').click();
    await button(page, '미리보기').click();
    const preview = page.getByRole('region', { name: '미리보기' });
    await expect(preview.locator('p > code')).toHaveText([...codes]);
    await button(page, '미리보기 닫기').click();
  }
  await editor.fill('- foo`\n- `bar`');
  await editor.evaluate((node: HTMLTextAreaElement) =>
    node.setSelectionRange(2, 5)
  );
  await button(page, '인라인 코드').click();
  await expect(editor).toHaveValue('- `foo`\n- `bar`');
  await button(page, '미리보기').click();
  await expect(
    page.getByRole('region', { name: '미리보기' }).locator('li')
  ).toHaveText(['foo', 'bar']);
});

test('보호한 주소를 로그인 뒤 복원하고 여러 탭에서 로그아웃한다', async ({
  api,
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.emulateMedia({ colorScheme: 'dark' });
  const url = api.url + '/members?page=2&member=1';
  await page.goto(url);
  await expect(
    page.getByRole('heading', { name: '운영 콘솔 로그인' })
  ).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  expect((await context.request.get(api.url + '/api/members')).status()).toBe(
    401
  );
  await page.getByLabel('비밀번호').fill(randomUUID());
  await button(page, '로그인').click();
  await expect(page.getByText('비밀번호가 일치하지 않습니다.')).toBeVisible();
  await api.login(page);
  await expect(page).toHaveURL(url);
  await expect(page.getByLabel('이름', { exact: true })).toHaveValue('김서윤');
  await button(page, '취소').click();
  await expect(page.locator('#member-9')).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true);
  const tab = await context.newPage();
  await tab.goto(api.url + '/posts');
  await expect(tab.locator('#post-1')).toBeVisible();
  await signOut(page);
  await expect(tab.getByLabel('비밀번호')).toBeVisible();
  await expect(tab.getByRole('table')).toHaveCount(0);
  expect((await context.request.get(api.url + '/api/posts')).status()).toBe(
    401
  );
  await page.reload();
  await expect(page.getByLabel('비밀번호')).toBeVisible();
});

test('다른 탭이 새로 로그인한 뒤에도 종료한 세션에 알림을 보내고 그 탭의 초안만 복원한다', async ({
  api,
  page,
  context,
}) => {
  const tab = await context.newPage();
  const url = api.url + '/posts/new';
  await Promise.all([page.goto(url), tab.goto(url)]);
  await expect(tab.getByLabel('비밀번호')).toBeVisible();
  await api.login(page);
  await api.login(tab);
  const title = tab.getByLabel('제목', { exact: true });
  await page.getByLabel('제목', { exact: true }).fill('직접 로그아웃');
  await title.fill('다른 탭 초안');
  await tab.getByLabel('분류', { exact: true }).selectOption('guide');
  await tab.getByLabel('본문', { exact: true }).fill('작성 중인 본문');
  await signOut(page);
  await expect(tab.getByText('로그아웃했습니다.')).toBeVisible();
  await expect(title).toHaveCount(0);
  await expect(tab.getByRole('navigation')).toHaveCount(0);
  expect(
    await tab.evaluate(() => localStorage.length + sessionStorage.length)
  ).toBe(0);
  await api.login(tab);
  await expect(title).toHaveValue('다른 탭 초안');
  await expect(tab.getByLabel('분류', { exact: true })).toHaveValue('guide');
  await expect(tab.getByLabel('본문', { exact: true })).toHaveValue(
    '작성 중인 본문'
  );
  await button(tab, '취소').click();
  await expect(tab.getByRole('alertdialog')).toBeVisible();
  await tab
    .getByRole('alertdialog')
    .getByRole('button', { name: '취소' })
    .click();
  await api.login(page);
  await expect(page.getByLabel('제목', { exact: true })).toHaveValue('');
});

async function expire(page: Page) {
  await page.evaluate(() => {
    const now = Date.now;
    Date.now = () => now() + 31 * 60_000;
    document.dispatchEvent(new Event('visibilitychange'));
    Date.now = now;
  });
  await expect(page.getByLabel('비밀번호')).toBeVisible();
}

for (const delivery of ['성공', '유실']) {
  test(`서버 폐기 전에 재확인한 탭도 닫고 초안을 복원한다 (응답 ${delivery})`, async ({
    api,
    page,
    context,
  }) => {
    const tab = await context.newPage();
    const url = api.url + '/posts/new';
    await Promise.all([page.goto(url), tab.goto(url)]);
    await expect(tab.getByLabel('비밀번호')).toBeVisible();
    await api.login(page);
    await api.login(tab);
    const body = tab.getByLabel('본문', { exact: true });
    await body.fill('폐기 전 초안');
    const requested = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    await page.route(
      '**/api/session',
      async route => {
        requested.resolve();
        await release.promise;
        if (delivery === '유실') {
          const result = await route.fetch();
          expect(result.ok()).toBe(true);
          await route.abort();
        } else await route.continue();
      },
      { times: 1 }
    );
    await signOut(page);
    await requested.promise;
    const checked = tab.waitForResponse(
      response =>
        response.url().endsWith('/api/session') &&
        response.request().method() === 'GET'
    );
    await expire(page);
    expect((await (await checked).json()).authenticated).toBe(true);
    await expect(body).toHaveValue('폐기 전 초안');
    release.resolve();
    await expect(tab.getByText('로그아웃했습니다.')).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('비밀번호')).toBeVisible();
    await expect(page.getByRole('navigation')).toHaveCount(0);
    await api.login(tab);
    await expect(body).toHaveValue('폐기 전 초안');
  });
}

test('앞 탭의 만료로 로그아웃 응답이 늦어져도 다른 탭의 재로그인과 초안 저장을 유지한다', async ({
  api,
  page,
  context,
}) => {
  const tab = await context.newPage();
  const url = api.url + '/posts/new';
  await Promise.all([page.goto(url), tab.goto(url)]);
  await expect(tab.getByLabel('비밀번호')).toBeVisible();
  await api.login(page);
  await api.login(tab);
  const title = tab.getByLabel('제목', { exact: true });
  const body = tab.getByLabel('본문', { exact: true });
  await title.fill('만료 중 다른 탭의 초안');
  await body.fill('남길 본문');
  const ended = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  await page.route(
    '**/api/session',
    async route => {
      const response = await route.fetch();
      expect(response.ok()).toBe(true);
      ended.resolve();
      await release.promise;
      await route.fulfill({ response });
    },
    { times: 1 }
  );
  await signOut(page);
  await ended.promise;
  await expire(page);
  await expect(tab.getByText('로그아웃했습니다.')).toBeVisible();
  await api.login(tab);
  const finished = page.waitForResponse(
    response =>
      response.url().endsWith('/api/session') &&
      response.request().method() === 'DELETE'
  );
  release.resolve();
  expect((await finished).ok()).toBe(true);
  await expect(title).toHaveValue('만료 중 다른 탭의 초안');
  await expect(body).toHaveValue('남길 본문');
  await button(tab, '저장').click();
  await expect(
    tab.getByRole('button', { name: /만료 중 다른 탭의 초안/ })
  ).toHaveCount(1);
});

test('로그아웃 응답을 잃고 재시도해도 다른 탭의 새 세션을 닫고 초안을 복원한다', async ({
  api,
  page,
  context,
}) => {
  const tab = await context.newPage();
  const url = api.url + '/posts/new';
  await Promise.all([page.goto(url), tab.goto(url)]);
  await expect(tab.getByLabel('비밀번호')).toBeVisible();
  await api.login(page);
  await api.login(tab);
  const title = tab.getByLabel('제목', { exact: true });
  await title.fill('재시도 중인 초안');
  const checking = await context.newPage();
  const fetched = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  await checking.route(
    '**/api/session',
    async route => {
      const response = await route.fetch();
      expect((await response.json()).authenticated).toBe(true);
      fetched.resolve();
      await release.promise;
      await route.fulfill({ response });
    },
    { times: 1 }
  );
  await checking.goto(url);
  await fetched.promise;
  await page.route(
    '**/api/session',
    async route => {
      const response = await route.fetch();
      expect(response.ok()).toBe(true);
      await route.abort();
    },
    { times: 1 }
  );
  await signOut(page);
  await expect(page.getByText(/로그아웃하지 못했습니다/)).toBeVisible();
  expect((await context.request.get(api.url + '/api/posts')).status()).toBe(
    401
  );
  await tab.route('**/api/session', route => route.abort(), { times: 1 });
  await signOut(page);
  await expect(page.getByLabel('비밀번호')).toBeVisible();
  await expect(tab.getByText('로그아웃했습니다.')).toBeVisible();
  await expect(tab.getByRole('navigation')).toHaveCount(0);
  release.resolve();
  await expect(checking.getByLabel('비밀번호')).toBeVisible();
  await expect(checking.getByRole('navigation')).toHaveCount(0);
  await api.login(tab);
  await expect(title).toHaveValue('재시도 중인 초안');
});

test('수정 응답을 잃어도 재로그인 후 이미 저장된 글을 이어서 수정한다', async ({
  api,
  page,
  context,
}) => {
  await page.goto(api.url + '/posts/1/edit');
  await api.login(page);
  const title = page.getByLabel('제목', { exact: true });
  const body = page.getByLabel('본문', { exact: true });
  await title.fill('응답을 잃은 수정');
  await page.route(
    '**/api/posts/1',
    async route => {
      expect(route.request().method()).toBe('PUT');
      const response = await route.fetch();
      expect(response.status()).toBe(200);
      await route.abort();
    },
    { times: 1 }
  );
  await button(page, '저장').click();
  await expect(page.getByText(/게시글을 저장하지 못했습니다/)).toBeVisible();
  await context.clearCookies();
  await button(page, '저장').click();
  await api.login(page);
  await expect(title).toHaveValue('응답을 잃은 수정');
  await body.fill('다음에 수정한 본문');
  await button(page, '저장').click();
  await expect(page.locator('#post-1')).toContainText('응답을 잃은 수정');
  await page.reload();
  await page.getByRole('button', { name: /응답을 잃은 수정/ }).click();
  await expect(page.getByRole('dialog')).toContainText('다음에 수정한 본문');
});

test('인증이 끊겨 저장할 수 없던 초안을 복원해도 다른 탭의 수정을 덮어쓰지 않는다', async ({
  api,
  page,
  context,
}) => {
  const url = api.url + '/posts/1/edit';
  await page.goto(url);
  await api.login(page);
  const title = page.getByLabel('제목', { exact: true });
  await title.fill('중단된 수정');
  await context.clearCookies();
  await button(page, '저장').click();
  await expect(page.getByLabel('비밀번호')).toBeVisible();
  const tab = await context.newPage();
  await tab.goto(url);
  await api.login(tab);
  await tab.getByLabel('제목', { exact: true }).fill('새 버전');
  await button(tab, '저장').click();
  await expect(tab.locator('#post-1')).toContainText('새 버전');
  await api.login(page);
  await expect(title).toHaveValue('중단된 수정');
  await button(page, '저장').click();
  await expect(page.getByRole('alert')).toContainText('게시글이 변경');
  await expect(title).toHaveValue('중단된 수정');
  await tab.reload();
  await expect(tab.locator('#post-1')).toContainText('새 버전');
});

test('초안을 불러오는 중에 다시 로그아웃해도 첫 수정 내용을 복원한다', async ({
  api,
  page,
  context,
}) => {
  await page.goto(api.url + '/posts/1/edit');
  await api.login(page);
  const title = page.getByLabel('제목', { exact: true });
  const body = page.getByLabel('본문', { exact: true });
  await title.fill('처음 편집하던 제목');
  await body.fill('처음 편집하던 본문');
  await context.clearCookies();
  await button(page, '저장').click();
  await expect(page.getByLabel('비밀번호')).toBeVisible();

  const loading = Promise.withResolvers<void>();
  const resume = Promise.withResolvers<void>();
  await page.route(
    '**/api/posts/1',
    async route => {
      loading.resolve();
      await resume.promise;
      await route.continue();
    },
    { times: 1 }
  );
  await api.login(page);
  await loading.promise;
  const tab = await context.newPage();
  await tab.goto(api.url + '/posts');
  await signOut(tab);
  await expect(page.getByLabel('비밀번호')).toBeVisible();
  resume.resolve();

  await api.login(page);
  await expect(title).toHaveValue('처음 편집하던 제목');
  await expect(body).toHaveValue('처음 편집하던 본문');
});

test('두 탭에서 직접 로그아웃한 경우 응답보다 알림이 먼저 와도 양쪽 초안을 폐기한다', async ({
  api,
  page,
  context,
}) => {
  const url = api.url + '/posts/new';
  await page.goto(url);
  await api.login(page);
  const tab = await context.newPage();
  await tab.goto(url);
  await tab.getByLabel('제목', { exact: true }).fill('두 번째 탭');
  await page.getByLabel('제목', { exact: true }).fill('첫 번째 탭');

  const ended = Promise.withResolvers<void>();
  const resume = Promise.withResolvers<void>();
  await page.route(
    '**/api/session',
    async route => {
      const response = await route.fetch();
      ended.resolve();
      await resume.promise;
      await route.fulfill({ response });
    },
    { times: 1 }
  );
  await signOut(page);
  await ended.promise;
  await signOut(tab);
  await expect(page.getByLabel('비밀번호')).toBeVisible();
  await expect(tab.getByLabel('비밀번호')).toBeVisible();
  resume.resolve();

  await api.login(page);
  await api.login(tab);
  await expect(page.getByLabel('제목', { exact: true })).toHaveValue('');
  await expect(tab.getByLabel('제목', { exact: true })).toHaveValue('');
});

test('직접 로그아웃이 실패하면 다른 탭에서 끊어진 편집을 다시 복원할 수 있다', async ({
  api,
  page,
  context,
}) => {
  await page.goto(api.url + '/posts/new');
  await api.login(page);
  const title = page.getByLabel('제목', { exact: true });
  await title.fill('계속 편집할 초안');
  await page.route('**/api/session', route => route.abort(), { times: 1 });
  await signOut(page);
  await expect(page.getByText(/로그아웃하지 못했습니다/)).toBeVisible();
  const tab = await context.newPage();
  await tab.goto(api.url + '/posts');
  await signOut(tab);
  await api.login(page);
  await expect(title).toHaveValue('계속 편집할 초안');
});

test('재로그인 전에 원글이 삭제되면 중단된 입력만 읽기 전용으로 제공한다', async ({
  api,
  page,
  context,
}) => {
  await page.goto(api.url + '/posts/1/edit');
  await api.login(page);
  await page.getByLabel('제목', { exact: true }).fill('삭제 전 수정');
  await page.getByLabel('본문', { exact: true }).fill('## 복사할 본문');
  await context.clearCookies();
  await button(page, '저장').click();
  await expect(page.getByLabel('비밀번호')).toBeVisible();

  const tab = await context.newPage();
  await tab.goto(api.url + '/posts');
  await api.login(tab);
  await tab.locator('#post-1').click();
  await tab.getByRole('dialog').getByRole('button', { name: '삭제' }).click();
  await tab
    .getByRole('alertdialog')
    .getByRole('button', { name: '삭제' })
    .click();
  await expect(tab.locator('#post-1')).toHaveCount(0);

  await api.login(page);
  const title = page.getByLabel('초안 제목');
  const body = page.getByLabel('초안 본문');
  await expect(title).toHaveValue('삭제 전 수정');
  await expect(body).toHaveValue('## 복사할 본문');
  await expect(title).not.toBeEditable();
  await expect(body).not.toBeEditable();
  await expect(button(page, '저장')).toHaveCount(0);
  await page.getByRole('link', { name: '목록으로 돌아가기' }).click();
  await page.getByRole('link', { name: '게시글 작성' }).click();
  await expect(page.getByLabel('제목', { exact: true })).toHaveValue('');
  await tab.reload();
  await expect(tab.locator('tbody tr').first()).toBeVisible();
  await expect(tab.locator('#post-1')).toHaveCount(0);
});

test('서버에서 검색 결과를 8건씩 받고 추가 조회 실패를 복구한다', async ({
  api,
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 540 });
  await page.goto(api.url + '/members');
  const list = page.locator('tbody tr');
  const first = page.waitForResponse(response =>
    response.url().includes('/api/members?')
  );
  await api.login(page);
  const data = await (await first).json();
  expect(data.total).toBe(24);
  expect(data.items).toHaveLength(8);
  await button(page, '2페이지').click();
  await expect(page.locator('#member-9')).toBeVisible();
  await page.getByRole('searchbox').fill('kim');
  await page.getByRole('searchbox').press('Enter');
  await page.getByLabel('상태 필터').selectOption('active');
  await page.getByLabel('역할 필터').selectOption('editor');
  await expect(list).toHaveCount(1);
  await expect(list).toContainText('김서윤');
  await expect(page).toHaveURL(/q=kim&status=active&role=editor$/);
  await button(page, '조회 조건 초기화').click();
  await expect(list).toHaveCount(8);
  await button(page, '회원 정렬').click();
  await expect(list.first()).toContainText('강민서');
  await button(page, '더 보기').click();
  await expect(list).toHaveCount(8);
  await page.route(
    '**/api/members?*page=2',
    route => route.fulfill({ status: 503, json: { code: 'unavailable' } }),
    { times: 1 }
  );
  await button(page, '더 불러오기').scrollIntoViewIfNeeded();
  await expect(page.getByText('목록을 불러오지 못했습니다.')).toBeVisible();
  await expect(list).toHaveCount(8);
  await button(page, '다시 시도').click();
  await expect(list).toHaveCount(16);
  await page.reload();
  await expect(list).toHaveCount(16);
  await button(page, '더 불러오기').scrollIntoViewIfNeeded();
  await expect(list).toHaveCount(24);
  await expect(page.getByText('모두 불러왔습니다.')).toBeVisible();
  await page.context().clearCookies();
  await button(page, '페이지').click();
  await expect(page.getByText(/로그인 시간이 만료/)).toBeVisible();
  await expect(list).toHaveCount(0);
});

test('서로 다른 세션에서 회원 변경을 공유하고 이전 버전의 저장은 거절한다', async ({
  api,
  page,
  browser,
}) => {
  await page.goto(api.url + '/members');
  await api.login(page);
  await button(page, '회원 등록').click();
  const name = page.getByLabel('이름', { exact: true });
  const email = page.getByLabel('이메일', { exact: true });
  await name.fill('회원 예제');
  await email.fill('SEOYUN.KIM@example.com');
  await button(page, '등록').click();
  await expect(page.getByText(/이미 등록된 이메일/)).toBeVisible();
  await email.fill('admin-test@example.com');
  await button(page, '등록').click();
  await page.locator('#member-25').click();
  await expect(name).toHaveValue('회원 예제');
  const other = await browser.newPage();
  try {
    await other.goto(api.url + '/members?member=25');
    await api.login(other);
    await other.getByLabel('이름', { exact: true }).fill('다른 브라우저');
    await button(other, '저장').click();
    await expect(other.locator('#member-25')).toContainText('다른 브라우저');
  } finally {
    await other.close();
  }
  await name.fill('이전 버전 변경');
  await button(page, '저장').click();
  await expect(page.getByText(/회원 정보가 변경/)).toBeVisible();
  await expect(name).toHaveValue('이전 버전 변경');
  await page.reload();
  await expect(name).toHaveValue('다른 브라우저');
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test('회원 등록 응답을 잃어도 같은 창에서 다시 등록하면 한 명만 보인다', async ({
  api,
  page,
}) => {
  await page.goto(api.url + '/members');
  await api.login(page);
  await button(page, '회원 등록').click();
  await page.getByLabel('이름', { exact: true }).fill('등록 재시도');
  const email = page.getByLabel('이메일', { exact: true });
  await email.fill('retry@example.com');
  await page.route(
    '**/api/members',
    async route => {
      const response = await route.fetch();
      expect(response.status()).toBe(200);
      await route.abort();
    },
    { times: 1 }
  );
  await button(page, '등록').click();
  await expect(page.getByText(/저장하지 못했습니다/)).toBeVisible();
  await expect(email).toHaveValue('retry@example.com');
  await button(page, '등록').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const saved = page.getByRole('button', { name: /등록 재시도/ });
  await expect(saved).toHaveCount(1);
  await expect(saved).toBeFocused();
  await button(page, '회원 등록').click();
  await page.getByLabel('이름', { exact: true }).fill('등록 재시도');
  await email.fill('retry@example.com');
  await button(page, '등록').click();
  await expect(page.getByText(/이미 등록된 이메일/)).toBeVisible();
});

test('서버가 등록한 뒤 응답만 끊겨도 다시 저장하면 글이 하나만 남는다', async ({
  api,
  page,
}) => {
  await page.goto(api.url + '/posts/new');
  await api.login(page);
  await page.getByLabel('제목', { exact: true }).fill('응답 중단 테스트');
  await page.getByLabel('본문', { exact: true }).fill('한 번만 등록');
  await page.route(
    '**/api/posts',
    async route => {
      const response = await route.fetch();
      expect(response.status()).toBe(200);
      await route.abort();
    },
    { times: 1 }
  );
  await button(page, '저장').click();
  await expect(page.getByText(/게시글을 저장하지 못했습니다/)).toBeVisible();
  await page.context().clearCookies();
  await button(page, '저장').click();
  await api.login(page);
  await expect(page.getByLabel('제목', { exact: true })).toHaveValue(
    '응답 중단 테스트'
  );
  await button(page, '저장').click();
  const saved = page.getByRole('button', { name: /응답 중단 테스트/ });
  await expect(saved).toHaveCount(1);
  await expect(saved).toBeFocused();
});

test('서버 게시글 작성·상세·수정·삭제와 목록으로의 초점 복귀', async ({
  api,
  page,
}) => {
  await page.goto(api.url + '/posts/new?category=notice');
  await api.login(page);
  await page.getByLabel('제목', { exact: true }).fill('점검 안내');
  await page.getByLabel('본문', { exact: true }).fill('**오후 1시** 점검');
  await button(page, '저장').click();
  const row = page.getByRole('button', { name: /점검 안내/ }).first();
  await expect(row).toBeFocused();
  await row.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('strong')).toHaveText('오후 1시');
  await dialog.getByRole('link', { name: '수정' }).click();
  await page.getByLabel('제목', { exact: true }).fill('점검 시각 변경');
  await button(page, '저장').click();
  const updated = page.getByRole('button', { name: /점검 시각 변경/ });
  await expect(updated).toBeFocused();
  await expect(page).toHaveURL(/\/posts\?category=notice$/);
  await page.reload();
  await updated.click();
  await dialog.getByRole('button', { name: '삭제' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: '삭제' })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('tbody tr').first()).toBeVisible();
  await expect(updated).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test('상세 요청을 재시도하고 다른 탭이 수정한 게시글의 삭제와 덮어쓰기를 막는다', async ({
  page,
  context,
  api,
}) => {
  await page.route(
    '**/api/posts/1',
    route => route.fulfill({ status: 503, json: { code: 'unavailable' } }),
    { times: 1 }
  );
  await page.goto(api.url + '/posts?post=1');
  await api.login(page);
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: '다시 시도' }).click();
  await expect(dialog.locator('strong')).toHaveText('오후 3시');

  const editor = await context.newPage();
  const publish = async (title: string) => {
    await editor.goto(api.url + '/posts/1/edit');
    await editor.getByLabel('제목', { exact: true }).fill(title);
    await button(editor, '저장').click();
    await expect(editor.locator('#post-1')).toContainText(title);
  };
  await publish('다른 탭에서 수정한 공지');
  await dialog.getByRole('button', { name: '삭제' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: '삭제' })
    .click();
  await expect(dialog.getByRole('alert')).toContainText(
    '변경되었거나 이미 삭제'
  );

  await dialog.getByRole('link', { name: '수정' }).click();
  const title = page.getByLabel('제목', { exact: true });
  await expect(title).toHaveValue('다른 탭에서 수정한 공지');
  await title.fill('저장 중인 변경');
  await publish('다른 탭의 최신 공지');
  await button(page, '저장').click();
  await expect(page.getByRole('alert')).toContainText('게시글이 변경');
  await expect(title).toHaveValue('저장 중인 변경');
  await editor.reload();
  await expect(editor.locator('#post-1')).toContainText('다른 탭의 최신 공지');
});

test('더 보기에서 마지막 회원을 저장한 뒤 갱신된 행을 화면 안에서 계속 볼 수 있다', async ({
  api,
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(api.url + '/members?mode=more&page=3');
  await api.login(page);
  const row = page.locator('#member-24');
  await row.click();
  await page.getByLabel('이름', { exact: true }).fill('수정한 회원');
  const resume = Promise.withResolvers<void>();
  await page.route(
    '**/api/members?*',
    async route => {
      await resume.promise;
      await route.continue();
    },
    { times: 1 }
  );
  await button(page, '저장').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  resume.resolve();
  await expect(row).toContainText('수정한 회원');
  await expect(row).toBeFocused();
  await expect(row).toBeInViewport();
});

test('회원 저장 중 입력을 잠그고 늦은 목록 응답이 검색 초점을 빼앗지 않는다', async ({
  api,
  page,
}) => {
  await page.goto(api.url + '/members?member=1');
  await api.login(page);
  const name = page.getByLabel('이름', { exact: true });
  await name.fill('저장할 회원');
  const saved = Promise.withResolvers<void>();
  const resume = Promise.withResolvers<void>();
  const refresh = Promise.withResolvers<void>();
  await page.route(
    '**/api/members/1',
    async route => {
      const response = await route.fetch();
      saved.resolve();
      await resume.promise;
      await route.fulfill({ response });
    },
    { times: 1 }
  );
  await page.route(
    '**/api/members?*',
    async route => {
      await refresh.promise;
      await route.continue();
    },
    { times: 1 }
  );
  await button(page, '저장').click();
  await saved.promise;
  await expect(name).not.toBeEditable();
  await expect(
    page.getByRole('dialog').getByLabel('역할', { exact: true })
  ).toBeDisabled();
  resume.resolve();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const input = page.getByRole('searchbox');
  await input.fill('검색 중');
  refresh.resolve();
  await expect(page.locator('#member-1')).toContainText('저장할 회원');
  await expect(input).toBeFocused();
});

test('삭제 응답 전에 상세에서 뒤로 가도 서버가 삭제한 글이 목록에 남지 않는다', async ({
  api,
  page,
}) => {
  await page.goto(api.url + '/posts');
  await api.login(page);
  const row = page.locator('#post-1');
  await row.click();
  await page.getByRole('dialog').getByRole('button', { name: '삭제' }).click();
  const deleted = Promise.withResolvers<void>();
  const resume = Promise.withResolvers<void>();
  await page.route(
    '**/api/posts/1',
    async route => {
      const response = await route.fetch();
      deleted.resolve();
      await resume.promise;
      await route.fulfill({ response });
    },
    { times: 1 }
  );
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: '삭제' })
    .click();
  await deleted.promise;
  await page.evaluate(() => history.back());
  await expect(page.getByRole('dialog')).toHaveCount(0);
  resume.resolve();
  await expect(page.locator('#post-9')).toBeVisible();
  await expect(row).toHaveCount(0);
  await expect(page).toHaveURL(api.url + '/posts');
});
