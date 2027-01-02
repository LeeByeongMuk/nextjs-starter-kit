import { randomUUID } from 'node:crypto';
import { join } from 'node:path';

import { chromium } from 'playwright';
import { expect } from 'playwright/test';

import { verifyStarterHome } from './interactions.mjs';
import { preview, restrictRequests, withMockApi } from './preview.mjs';

const apps = join(import.meta.dirname, '../../../../apps');
const button = (page, name) => page.getByRole('button', { name, exact: true });

async function signIn(page, account) {
  const { origin } = new URL(account);
  const session = origin + '/api/auth/session';
  const pending = Promise.withResolvers();
  const submit = button(page, '로그인');
  const password = page.getByLabel('비밀번호', { exact: true });
  let submissions = 0;
  page.on('request', request => {
    if (request.url() === origin + '/api/auth/callback/credentials')
      submissions++;
  });
  await page.route(
    session,
    async route => {
      await pending.promise;
      await route.fallback();
    },
    { times: 1 }
  );
  try {
    await Promise.all([page.waitForRequest(session), page.goto(account)]);
    await expect(page).toHaveURL(origin + '/signin?callbackUrl=%2Faccount');
    await expect(submit).toBeDisabled();
    await page
      .getByLabel('이메일', { exact: true })
      .fill('browser@example.test');
    await password.fill('Aa7!' + randomUUID().slice(0, 10));
    await password.press('Enter');
  } finally {
    pending.resolve();
  }
  await expect(submit).toBeEnabled();
  expect(submissions).toBe(0);
  await submit.click();
  await expect(page).toHaveURL(account);
  await expect(page.getByRole('heading', { name: '내 계정' })).toBeVisible();
  expect(submissions).toBe(1);
}

async function signOut(page) {
  const { origin } = new URL(page.url());
  const list = origin + '/post?type=faq#post-list-heading';
  const category = page.getByRole('combobox', { name: '분류' });
  const create = page.getByRole('link', { name: '글쓰기', exact: true });
  await page.goto(list);
  await expect(category).toHaveValue('faq');
  await expect(create).toBeVisible();
  await Promise.all([
    page.waitForEvent('domcontentloaded'),
    button(page, '로그아웃').click(),
  ]);
  await expect(page).toHaveURL(list);
  await expect(category).toHaveValue('faq');
  await expect(
    page.getByRole('link', { name: '로그인', exact: true })
  ).toBeVisible();
  await expect(create).toHaveCount(0);

  const session = await page.request.get(origin + '/api/auth/session', {
    maxRedirects: 0,
  });
  expect(session.status()).toBe(200);
  expect((await session.json()) === null, '로그아웃 후 세션 종료').toBe(true);
  await page.goto(origin + '/account');
  await expect(page).toHaveURL(origin + '/signin?callbackUrl=%2Faccount');
  await expect(button(page, '로그인')).toBeEnabled();
}

async function assistant(page) {
  const title = '일요일 점검 안내';
  const body = '오전 9시에 시작합니다.';
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    '공지 초안 도우미'
  );
  await expect(page.getByText(/모의 에이전트가/)).toBeVisible();
  const { origin } = new URL(page.url());
  const draft = await page.request.post(origin + '/assistant/draft', {
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    data: '0',
  });
  expect(draft.status()).toBe(404);
  expect(draft.headers()['cache-control']).toBe('no-store');
  expect(await draft.text()).toBe('');
  await button(page, '초안 작성').press('Enter');
  await button(page, '작성 중단').press('Enter');
  await button(page, '오류 재현').click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    '다시 시도'
  );
  await button(page, '다시 시도').click();
  await button(page, '거절').click();
  await expect(page.getByText(/초안을 거절했습니다/)).toBeVisible();
  await expect(
    page.getByRole('heading', { name: /보관한 초안 [1-9]/ })
  ).toHaveCount(0);
  await button(page, '초안 작성').click();
  await page.getByLabel('공지 제목', { exact: true }).fill(title);
  const input = page.getByLabel('공지 본문', { exact: true });
  await input.fill('<b>오전 9시</b>에 시작합니다.');
  await expect(page.getByRole('form').getByRole('alert')).toContainText(
    '일반 텍스트'
  );
  const article = page.getByRole('article', { name: '공지 미리보기' });
  await expect(article).toHaveCount(0);
  await input.fill(body);
  await expect(article).toContainText(body);
  await expect(article.locator('b')).toHaveCount(0);
  await button(page, '승인하고 초안 저장').press('Enter');
  const saved = page.getByRole('heading', { name: '보관한 초안 1건' });
  await expect(saved).toBeVisible();
  await page.reload();
  await expect(saved).toBeVisible();
  await page.getByText(title, { exact: true }).click();
  await expect(page.getByText(body, { exact: true })).toBeVisible();
  await discardUnstoredDraft(page);
}

async function discardUnstoredDraft(page) {
  const key = 'frontend-kit:assistant:approved';
  await page.evaluate(name => sessionStorage.setItem(name, '{'), key);
  await button(page, '초안 작성').click();
  const title = '저장하지 못한 공지';
  await page.getByLabel('공지 제목', { exact: true }).fill(title);
  await button(page, '승인하고 초안 저장').click();

  const discard = button(page, '저장하지 않은 초안 버리기');
  const dialog = page.getByRole('alertdialog', {
    name: '저장하지 않은 초안을 버릴까요?',
  });
  await discard.press('Enter');
  await expect(button(dialog, '취소')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(discard).toBeFocused();
  await expect(page.getByRole('article')).toContainText(title);
  await discard.press('Enter');
  await button(dialog, '버리기').click();
  await expect(button(page, '초안 작성')).toBeFocused();
  expect(await page.evaluate(name => sessionStorage.getItem(name), key)).toBe(
    '{'
  );
}

async function openui(page) {
  const engines = ['OpenUI', 'A2UI'];
  const board = name => page.getByRole('region', { name, exact: true });
  const ready = button(page, '다시 실행');
  const table = page.getByRole('table');
  const input = page.getByText('측정 방법과 입력 원문', { exact: true });
  await expect(ready).toBeVisible({ timeout: 10000 });
  for (const name of engines) {
    const rows = board(name).getByRole('button');
    await expect(rows).toHaveCount(3);
    const title = board(name).getByRole('button', {
      name: /정기 점검 일정 안내/,
    });
    await title.press('Enter');
    await expect(title).toHaveAttribute('aria-expanded', 'true');
    await expect(board(name).getByText(/토요일 오전/)).toBeVisible();
    await title.press('Space');
    await expect(title).toHaveAttribute('aria-expanded', 'false');
  }
  await input.click();
  const entries = await page.locator('pre').allTextContents();
  expect(entries).toHaveLength(4);
  expect(JSON.parse(entries[0]).params.id).toBe(1);
  expect(JSON.parse(entries[2]).context.id).toBe(1);
  for (const [index, name] of engines.entries()) {
    const row = table.getByRole('row', { name: new RegExp(name) });
    const cells = await row.getByRole('cell').allTextContents();
    expect(Number(cells[0].replace(/\D/g, ''))).toBe(
      Buffer.byteLength(entries[2 * index + 1])
    );
    for (const time of cells.slice(1)) expect(time).toMatch(/\d/);
  }
  await ready.press('Enter');
  await button(page, '중단').press('Enter');
  await expect(ready).toBeFocused();
  await button(page, '오류 재현').click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    '삭제 요청을 차단했습니다'
  );
  await expect(table.getByText('오류', { exact: true })).toHaveCount(2);
  await expect(ready).toBeFocused();
  await ready.press('Enter');
  await expect(ready).toBeVisible({ timeout: 10000 });
  await expect(table.getByText('오류', { exact: true })).toHaveCount(0);
  for (const name of engines)
    await expect(board(name).getByRole('button')).toHaveCount(3);
}

async function live(page) {
  const feed = page.getByRole('region', { name: '최근 공지' });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('공지 알림');
  await expect(feed.getByRole('listitem')).toHaveCount(2, { timeout: 14000 });
  const scope = page.getByLabel('받을 공지', { exact: true });
  const keyword = page.getByLabel('제목에 포함할 단어', { exact: true });
  await expect(keyword).toHaveCount(0);
  await scope.selectOption('keyword');
  await button(page, '설정 저장').press('Enter');
  await expect(keyword).toHaveAttribute('aria-invalid', 'true');
  await keyword.fill('검색');
  await button(page, '설정 저장').press('Enter');
  await expect(feed.getByRole('listitem')).toHaveCount(1);
  await expect(feed.getByRole('listitem')).toContainText('검색');
  await button(page, '수신 멈추기').press('Enter');
  await expect(feed.getByRole('listitem')).toHaveCount(0);
  await button(page, '다시 연결').press('Enter');
  await expect(feed.getByRole('listitem')).toContainText('검색');
  await page.reload();
  await expect(keyword).toHaveValue('검색');
  await expect(feed.getByRole('listitem')).toContainText('검색');
  await scope.selectOption('all');
  await button(page, '설정 저장').click();
  await expect(keyword).toHaveCount(0);
  await expect(feed.getByRole('listitem')).toHaveCount(2, { timeout: 14000 });
  await button(page, '수신 멈추기').press('Enter');
  await button(page, '다시 연결').press('Enter');
  await expect(feed.getByRole('listitem')).toHaveCount(2, { timeout: 3500 });
}

async function inspect(browser, url, run, options) {
  const page = await browser.newPage({
    viewport: { width: 360, height: 820 },
    colorScheme: 'dark',
    serviceWorkers: 'block',
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.name));
  try {
    await restrictRequests(page, url, errors, options);
    if (options?.open) await options.open(page, url);
    else await page.goto(url);
    await run(page);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(page.viewportSize().width);
    expect(errors).toEqual([]);
  } finally {
    await page.close();
  }
}

async function editBoard(page) {
  const title = page.getByRole('textbox', { name: '페이지 제목' });
  await expect(title).toHaveValue('공지 홈');
  await title.fill('브라우저에서 확인한 초안');
  await button(page, '임시 저장').click();
  await expect(page.getByText('초안을 저장했습니다.')).toBeVisible();
  await title.fill('게시할 구성');
  await button(page, '게시').click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Meta+z');
  await page.keyboard.press('Control+z');
  await expect(page.getByLabel('페이지 제목', { exact: true })).toHaveValue(
    '게시할 구성'
  );
  await button(dialog, '게시하기').click();
  await expect(page.getByText('구성을 게시했습니다.')).toBeVisible();
  await page.reload();
  await expect(title).toHaveValue('게시할 구성');
  await button(page, '버전 0 복원').click();
  await button(dialog, '초안으로 복원').click();
  await expect(title).toHaveValue('공지 홈');
}

async function viewBoard(page) {
  await page.getByRole('link', { name: '공지 홈', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('공지 홈');
  await expect(
    page.getByRole('link', { name: '모든 공지 보기' })
  ).toHaveAttribute('href', '/notices');
}

/** 브라우저 저장소를 분리해 각 선택 화면을 처음부터 확인한다. */
export async function verifyGeneratedSurfaces(browser, url, template) {
  const route = path => new URL(path, url).href;
  if (template === 'admin') {
    await inspect(browser, route('/board'), editBoard);
    return;
  }
  await inspect(browser, route('/'), viewBoard);
  await inspect(browser, route('/assistant'), assistant);
  await inspect(browser, route('/openui'), openui);
  await inspect(browser, route('/live'), live);
}

if (import.meta.main) {
  const browser = await chromium.launch();
  try {
    const playground = join(apps, 'playground');
    await withMockApi(playground, api =>
      preview(
        playground,
        'next',
        async url => {
          await inspect(browser, new URL('/account', url).href, signOut, {
            open: signIn,
          });
          await inspect(browser, url, assistant);
          await inspect(browser, new URL('/openui', url).href, openui);
        },
        {
          path: '/assistant',
          env: {
            AUTH_SECRET: randomUUID(),
            AUTH_TRUST_HOST: 'true',
            APP_API_URL: api,
          },
        }
      )
    );
    await preview(
      join(apps, 'starter'),
      'next',
      async url => {
        await inspect(browser, url, verifyStarterHome, { starter: true });
        await inspect(browser, url, async page => {
          await page.getByRole('link', { name: '공지 알림' }).click();
          await live(page);
        });
      },
      {
        path: '/',
        env: {
          APP_API_URL: undefined,
          LIVE_NOTIFICATIONS: 'true',
          LIVE_PREFERENCES: 'true',
        },
      }
    );
  } finally {
    await browser.close();
  }
  process.stdout.write(
    'Starter 이름 미리보기, 로그인과 로그아웃, 초안 승인과 탭별 저장, OpenUI·A2UI 비교, 공지 수신과 설정 검증을 통과했습니다.\n'
  );
}
