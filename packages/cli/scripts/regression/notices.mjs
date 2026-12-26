import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { chromium } from 'playwright';
import { expect } from 'playwright/test';

import { preview } from './preview.mjs';

const apps = join(import.meta.dirname, '../../../../apps');
const execute = promisify(execFile);
async function readMobile(origin, ...args) {
  const { stdout } = await execute(process.execPath, args, {
    cwd: join(apps, 'mobile'),
    env: { ...process.env, EXPO_PUBLIC_NOTICE_API_URL: origin },
    timeout: 30000,
  });
  return JSON.parse(stdout);
}

const title = '주말 운영 시간 안내';
const updated = '주말 운영 시간 변경';
const body =
  '토요일은 오후 3시부터 운영합니다.\n<strong>일요일은 휴무입니다.</strong>';
const button = (page, name) => page.getByRole('button', { name, exact: true });
const heading = (page, name) =>
  page.getByRole('heading', { name, level: 1, exact: true });

async function login(page, url, password) {
  if (url) await page.goto(url);
  const field = page.getByLabel('비밀번호', { exact: true });
  await field.focus();
  await page.keyboard.insertText(password);
  await button(page, '로그인').click();
}

async function save(page, name, status) {
  await page.getByLabel('제목', { exact: true }).fill(name);
  await page.getByLabel('본문', { exact: true }).fill(body);
  await page.getByLabel('분류', { exact: true }).selectOption('notice');
  await page.getByLabel('상태', { exact: true }).selectOption(status);
  await button(page, '저장').click();
  const row = page.getByRole('button', { name: new RegExp(name) });
  await expect(row).toBeFocused();
  return row;
}

async function edit(page, row) {
  await row.click();
  await page.getByRole('dialog').getByRole('link', { name: '수정' }).click();
}

async function verifyViewer(page, origin, password, id) {
  await login(page, origin + '/posts/' + id + '/edit', password);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(title);
  await expect(dialog.getByRole('link', { name: '수정' })).toHaveCount(0);
  await expect(button(dialog, '삭제')).toHaveCount(0);
  await expect(dialog.getByRole('textbox')).toHaveCount(0);
  await expect(button(dialog, '저장')).toHaveCount(0);
  await expect(dialog.getByRole('region', { name: '본문' })).toContainText(
    '토요일'
  );
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole('navigation', { name: '관리 메뉴' })
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: new RegExp(title) })
  ).toBeFocused();
  await expect(page.getByRole('link', { name: '게시글 작성' })).toHaveCount(0);
  await expect(
    page.getByRole('textbox', { name: '본문', exact: true })
  ).toHaveCount(0);
  await expect(button(page, '저장')).toHaveCount(0);
  const result = await page.evaluate(async postId => {
    const session = await fetch('/api/session').then(response =>
      response.json()
    );
    const { version } = await fetch('/api/posts/' + postId).then(current =>
      current.json()
    );
    const response = await fetch('/api/posts/' + postId, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Request': '1' },
      body: JSON.stringify({ version }),
    });
    return {
      canRead: Boolean(version),
      role: session.role,
      draft: 'draftScope' in session,
      status: response.status,
    };
  }, id);
  expect(result).toEqual({
    canRead: true,
    role: 'viewer',
    draft: false,
    status: 403,
  });
}

async function verifyHidden(web, url, id, origin) {
  const { detail, list } = await readMobile(
    origin,
    'tests/read-notice.mjs',
    id
  );
  expect(detail).toEqual({ status: 'not-found' });
  expect(list.status).toBe('ready');
  expect(list.data.items.some(item => item.id === id)).toBe(false);
  const board = await readMobile(origin, 'tests/read-board.mjs');
  expect(board.notices).toEqual(list.data);
  await web.goto(url + '/board');
  await expect(web.getByRole('link', { name: title, exact: true })).toHaveCount(
    0
  );
  await web.goto(url + '/notices/' + id);
  await expect(heading(web, '공지사항을 찾을 수 없습니다.')).toBeVisible();
}

async function checkWidth(page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth)
  ).toBeLessThanOrEqual(page.viewportSize().width);
}

async function verifyPublished(web, url, id, name, origin) {
  const { detail, list } = await readMobile(
    origin,
    'tests/read-notice.mjs',
    id
  );
  expect(list.status).toBe('ready');
  const summary = list.data.items.find(item => item.id === id);
  expect(summary).toMatchObject({ id, title: name });
  expect(detail).toEqual({ status: 'ready', data: { ...summary, body } });
  const { notices, spec } = await readMobile(origin, 'tests/read-board.mjs');
  expect(notices).toEqual(list.data);
  await web.goto(url);
  await web.getByRole('link', { name: '공지 홈', exact: true }).click();
  await expect(
    heading(web, spec.elements[spec.root].props.title)
  ).toBeVisible();
  await expect(web.locator('article li a')).toHaveText(
    spec.elements['block-latest'].props.items.map(item => item.title)
  );
  await checkWidth(web);
  await web.getByRole('link', { name: '모든 공지 보기' }).click();
  await expect(heading(web, '공지사항')).toBeVisible();
  const link = web.getByRole('link', { name, exact: true });
  await expect(link).toHaveAttribute('href', '/notices/' + id);
  await checkWidth(web);
  await link.press('Enter');
  await expect(heading(web, name)).toBeVisible();
  await expect(web.locator('article p')).toHaveText(body);
  await expect(web.locator('article strong')).toHaveCount(0);
  await checkWidth(web);
  await web.getByRole('link', { name: '목록으로 돌아가기' }).click();
  await expect(link).toBeVisible();
}

async function publishedTitle(web, url, origin, title, revision) {
  const board = await readMobile(origin, 'tests/read-board.mjs');
  expect(board.revision).toBe(revision);
  expect(board.spec.elements[board.spec.root].props.title).toBe(title);
  await web.goto(url + '/board');
  await expect(heading(web, title)).toBeVisible();
  await checkWidth(web);
}

async function verifyBuilder(admin, viewer, web, url, origin, password) {
  const initial = '공지 홈';
  const title = '이달의 소식';
  const field = page => page.getByRole('textbox', { name: '페이지 제목' });
  await admin.goto(origin + '/board');
  const other = await admin.context().newPage();
  try {
    await other.goto(origin + '/board');
    await expect(field(other)).toHaveValue(initial);
    await field(admin).fill(title);
    await button(admin, '모바일').click();
    await expect(button(admin, '모바일')).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await button(admin, '임시 저장').click();
    await expect(admin.getByText('초안을 저장했습니다.')).toBeVisible();
    await publishedTitle(web, url, origin, initial, 0);
    await viewer.goto(origin + '/board');
    await expect(heading(viewer, '공지 홈 미리보기')).toBeVisible();
    await expect(field(viewer)).toHaveCount(0);
    await expect(viewer.getByText(title, { exact: true })).toHaveCount(0);
    await expect(button(viewer, '게시')).toHaveCount(0);
    await field(other).fill('다른 탭의 변경');
    await button(other, '임시 저장').click();
    await expect(other.getByRole('alert')).toContainText('다른 곳에서');
    await expect(field(other)).toHaveValue('다른 탭의 변경');
    await button(other, '최신 구성').click();
    await button(other.getByRole('alertdialog'), '불러오기').click();
    await expect(field(other)).toHaveValue(title);
    await field(admin).fill('게시 전 변경');
    await admin.context().clearCookies();
    await button(admin, '임시 저장').click();
    await login(admin, null, password);
    await expect(field(admin)).toHaveValue('게시 전 변경');
    await field(admin).fill(title);
    await button(admin, '게시').click();
    await expect(admin.getByRole('alertdialog')).toBeVisible();
    await admin.keyboard.press('Meta+z');
    await admin.keyboard.press('Control+z');
    await expect(admin.getByLabel('페이지 제목', { exact: true })).toHaveValue(
      title
    );
    await button(admin.getByRole('alertdialog'), '게시하기').click();
    await expect(admin.getByText('구성을 게시했습니다.')).toBeVisible();
    await publishedTitle(web, url, origin, title, 1);
    await button(admin, '버전 0 복원').click();
    await button(admin.getByRole('alertdialog'), '초안으로 복원').click();
    await expect(field(admin)).toHaveValue(initial);
    await publishedTitle(web, url, origin, title, 1);
    await button(admin, '게시').click();
    await button(admin.getByRole('alertdialog'), '게시하기').click();
    await expect(admin.getByText('구성을 게시했습니다.')).toBeVisible();
    await publishedTitle(web, url, origin, initial, 2);
  } finally {
    await other.close();
  }
}

async function exercise(browser, origin, url, passwords) {
  const manager = await browser.newContext();
  const admin = await manager.newPage();
  const viewer = await browser.newPage();
  const web = await browser.newPage({
    viewport: { width: 320, height: 720 },
    colorScheme: 'dark',
  });
  const live = await browser.newPage();
  const feed = live.getByRole('region', { name: '최근 공지' });
  const errors = [];
  for (const page of [admin, viewer, web, live])
    page.on('pageerror', error => errors.push(error.message));
  const guest = await web.request.get(origin + '/api/posts');
  expect(guest.status()).toBe(401);
  await login(
    admin,
    origin + '/posts/new?category=notice',
    passwords.ADMIN_PASSWORD
  );
  await expect(
    admin.getByRole('navigation', { name: '관리 메뉴' })
  ).toBeVisible();
  const draft = await save(admin, title, 'draft');
  const id = (await draft.getAttribute('id')).slice('post-'.length);
  await verifyHidden(web, url, id, origin);
  await live.goto(url + '/live');
  await expect(feed.getByRole('status')).toContainText('수신 중');
  await expect(feed).not.toContainText(title);
  await edit(admin, draft);
  const published = await save(admin, title, 'published');
  await verifyPublished(web, url, id, title, origin);
  await expect(feed).toContainText(title, { timeout: 15000 });
  await expect(feed).not.toContainText(body);
  await verifyViewer(viewer, origin, passwords.ADMIN_VIEWER_PASSWORD, id);
  await edit(admin, published);
  const row = await save(admin, updated, 'published');
  await web.setViewportSize({ width: 1280, height: 800 });
  await web.emulateMedia({ colorScheme: 'light' });
  await verifyPublished(web, url, id, updated, origin);
  await expect(feed).toContainText(updated, { timeout: 15000 });
  await expect(feed).not.toContainText(title);
  await row.click();
  await button(admin.getByRole('dialog'), '삭제').click();
  await button(admin.getByRole('alertdialog'), '삭제').click();
  await expect(row).toHaveCount(0);
  await verifyHidden(web, url, id, origin);
  await expect(feed).not.toContainText(updated, { timeout: 15000 });
  await expect(feed.getByRole('status')).toContainText('수신 중');
  await live.close();
  await verifyBuilder(
    admin,
    viewer,
    web,
    url,
    origin,
    passwords.ADMIN_PASSWORD
  );
  expect(errors).toEqual([]);
}

async function inspect(origin, passwords) {
  await preview(
    join(apps, 'starter'),
    'next',
    async url => {
      const browser = await chromium.launch();
      try {
        await exercise(browser, origin, url, passwords);
      } finally {
        await browser.close();
      }
    },
    { path: '', env: { APP_API_URL: origin, LIVE_NOTIFICATIONS: 'true' } }
  );
}

const credentials = {
  ADMIN_PASSWORD: randomUUID(),
  ADMIN_VIEWER_PASSWORD: randomUUID(),
};
await preview(
  join(apps, 'admin'),
  'admin',
  origin => inspect(origin, credentials),
  { path: '', api: true, env: credentials }
);
process.stdout.write(
  '공지 권한과 게시·수정·삭제, 편집 충돌·버전 복원, 웹과 모바일의 공지 홈·목록·상세와 웹 실시간 알림 검증을 통과했습니다.\n'
);
