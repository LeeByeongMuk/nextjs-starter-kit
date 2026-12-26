import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test, type TestContext } from 'node:test';

import {
  NOTICE_PAGE_SIZE,
  noticeListPath,
  NoticeListSchema,
  noticePath,
  NoticeSchema,
} from '@frontend-kit/core/notices';
import { RESOURCE_MIME_TYPE } from '@modelcontextprotocol/ext-apps/server';
import { chromium } from 'playwright';
import { expect } from 'playwright/test';

import { startPreview } from './preview.ts';
import { firstPage, resourceUri } from './tools.ts';

async function openApp(t: TestContext, url: string) {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    if (new URL(route.request().url()).origin === url) return route.continue();
    errors.push('외부 요청');
    return route.abort();
  });
  t.after(() => assert.deepEqual(errors, []));
  await page.goto(url);
  await expect(page.locator('iframe')).toHaveAttribute(
    'sandbox',
    'allow-scripts'
  );
  const app = page.frameLocator('iframe');
  await expect(app.getByRole('searchbox')).toBeVisible();
  assert.equal(await app.locator('body').evaluate(() => window.origin), 'null');
  return { page, app };
}

test('표준 입출력에서 공개 공지 도구 두 개와 격리된 화면 한 개만 제공한다', async t => {
  const { client, close, url } = await startPreview();
  t.after(close);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(tool => tool.name).sort(), [
    'get_notice',
    'list_notices',
  ]);
  for (const tool of tools) {
    assert.deepEqual(tool._meta?.ui, { resourceUri });
    assert.equal(tool.annotations?.readOnlyHint, true);
    assert.equal(tool.annotations?.openWorldHint, false);
    assert.equal(tool.annotations?.destructiveHint, false);
    assert.equal(tool.inputSchema.additionalProperties, false);
  }
  const { resources } = await client.listResources();
  assert.deepEqual(
    resources.map(item => item.uri),
    [resourceUri]
  );
  const { contents } = await client.readResource({ uri: resourceUri });
  assert.equal(contents[0].mimeType, RESOURCE_MIME_TYPE);
  assert.deepEqual(resources[0]._meta, contents[0]._meta);
  assert.deepEqual(contents[0]._meta?.ui, {
    csp: {
      connectDomains: [],
      resourceDomains: [],
      frameDomains: [],
      baseUriDomains: [],
    },
    permissions: {},
    prefersBorder: true,
  });
  assert.ok('text' in contents[0]);
  assert.match(contents[0].text, /connect-src 'none'/);
  assert.doesNotMatch(contents[0].text, /<script\s+[^>]*src=/i);
  const list = NoticeListSchema.parse(
    (await client.callTool(firstPage)).structuredContent
  );
  assert.ok(list.items.some(item => item.id === '1'));
  for (const id of ['2', '4', 'missing']) {
    assert.ok(!list.items.some(item => item.id === id));
    const result = await client.callTool({
      name: 'get_notice',
      arguments: { id },
    });
    assert.equal(result.isError, true);
    assert.equal(result.structuredContent, undefined);
  }
  const result = await client.callTool({
    name: 'get_notice',
    arguments: { id: '1' },
  });
  assert.equal(NoticeSchema.parse(result.structuredContent).id, '1');
  for (const invalid of [
    { name: 'list_notices', arguments: { page: 0 } },
    { name: 'list_notices', arguments: { query: '가'.repeat(101) } },
    { name: 'list_notices', arguments: { category: 'guide' } },
    { name: 'get_notice', arguments: { id: '../posts' } },
    { name: 'get_notice', arguments: { id: '1', status: 'draft' } },
  ])
    assert.equal((await client.callTool(invalid)).isError, true);
  await assert.rejects(client.callTool({ name: 'edit_notice', arguments: {} }));
  await assert.rejects(client.readResource({ uri: 'ui://notices/admin.html' }));
  const post = (body: unknown, origin = url) =>
    fetch(url + '/tools/call', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', origin },
      body: JSON.stringify(body),
    });
  assert.equal((await post(firstPage, 'null')).status, 403);
  assert.equal(
    (await post({ ...firstPage, name: 'list_members' })).status,
    400
  );
  assert.equal((await post({ ...firstPage, url: '/api/session' })).status, 400);
  assert.equal((await post('가'.repeat(2048))).status, 413);
  assert.equal((await fetch(url + '/api/posts')).status, 404);
});

test('브라우저에서 검색, 상세, 초점 복귀, 빈 결과와 초기화를 확인한다', async t => {
  const { close, url } = await startPreview();
  t.after(close);
  const { page, app } = await openApp(t, url);
  const search = app.getByRole('searchbox', { name: '공지 제목' });
  const notice = app.getByRole('button', { name: /고객센터/ });
  await search.fill('고객센터');
  await search.press('Enter');
  await expect(app.getByRole('status')).toHaveText('검색 결과 1건');
  await notice.press('Enter');
  await expect(app.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(app.getByRole('article').locator('strong')).toContainText(
    '오후 3시'
  );
  await expect(page.getByRole('status')).toHaveText('get_notice');
  await app.getByRole('button', { name: '목록으로' }).click();
  await expect(notice).toBeFocused();
  await expect(search).toHaveValue('고객센터');
  await page.setViewportSize({ width: 320, height: 680 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await search.fill('검색 결과가 없는 제목');
  await app.getByRole('button', { name: '검색', exact: true }).click();
  await expect(app.getByText(/검색 결과가 없습니다/)).toBeVisible();
  await app.getByRole('button', { name: '검색 초기화' }).click();
  await expect(search).toHaveValue('');
  await expect(notice).toBeVisible();
  assert.ok(
    await app
      .locator('html')
      .evaluate(element => element.scrollWidth <= element.clientWidth)
  );
});

test('페이지를 넘겨 검색하고 공개 계약 오류와 리디렉션을 차단한 뒤 다시 조회한다', async t => {
  const items = Array.from({ length: NOTICE_PAGE_SIZE + 1 }, (_, index) => ({
    id: String(index),
    title: index === NOTICE_PAGE_SIZE ? '마지막 제목' : '공지 ' + index,
    updatedAt: new Date(0).toISOString(),
  }));
  const last = items.at(-1)!;
  const detail = {
    ...last,
    body: '**안내** [링크](https://example.invalid) ![그림](https://example.invalid/image) <img src="/sample">',
  };
  let body: unknown = detail;
  let redirect = false;
  const requests: string[] = [];
  const api = createServer((req, res) => {
    const path = req.url ?? '';
    requests.push(req.method + ' ' + path);
    if (req.headers.cookie || req.headers.authorization)
      requests.push('인증 헤더 전송');
    res.setHeader('Content-Type', 'application/json');
    if (path === noticePath(last.id)) {
      if (redirect) return res.writeHead(302, { Location: '/api/posts' }).end();
      return res.end(JSON.stringify(body));
    }
    const page = path === noticeListPath(1) ? 1 : 2;
    res.end(
      JSON.stringify({
        items: items.slice(
          (page - 1) * NOTICE_PAGE_SIZE,
          page * NOTICE_PAGE_SIZE
        ),
        total: items.length,
        page,
      })
    );
  });
  api.listen(0, '127.0.0.1');
  await once(api, 'listening');
  t.after(() => api[Symbol.asyncDispose]());
  const address = api.address();
  assert.ok(address && typeof address !== 'string');
  const { close, url, client } = await startPreview(String(address.port));
  t.after(close);
  const matches = await client.callTool({
    name: 'list_notices',
    arguments: { query: ' 마지막 ' },
  });
  assert.deepEqual(matches.structuredContent, {
    items: [last],
    page: 1,
    total: 1,
  });
  const get = { name: 'get_notice', arguments: { id: last.id } };
  for (body of [
    { ...detail, author: '비공개' },
    { ...detail, id: 'other' },
    'x'.repeat(150000),
  ]) {
    const result = await client.callTool(get);
    assert.equal(result.isError, true);
    assert.doesNotMatch(JSON.stringify(result), /비공개/);
  }
  const { app } = await openApp(t, url);
  await app.getByRole('button', { name: '다음' }).click();
  const notice = app.getByRole('button', { name: /마지막 제목/ });
  redirect = true;
  await notice.click();
  await expect(app.getByRole('alert')).toBeVisible();
  redirect = false;
  body = detail;
  await app.getByRole('button', { name: '다시 시도' }).click();
  await expect(app.getByRole('article')).toContainText('안내');
  await expect(app.getByRole('article')).toContainText('그림');
  await expect(app.locator('article a, article img')).toHaveCount(0);
  await app.getByRole('button', { name: '목록으로' }).click();
  await expect(notice).toBeFocused();
  assert.deepEqual(
    new Set(requests),
    new Set([
      'GET ' + noticeListPath(1),
      'GET ' + noticeListPath(2),
      'GET ' + noticePath(last.id),
    ])
  );
});

test('호스트의 첫 공지 조회가 멈추면 화면에서 재시도할 수 있다', async t => {
  const { close, url } = await startPreview();
  t.after(close);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.route('**/tools/call', () => {}, { times: 1 });
  await page.goto(url);
  const app = page.frameLocator('iframe');
  await expect(app.getByRole('alert')).toContainText('다시 시도', {
    timeout: 15000,
  });
  await app.getByRole('button', { name: '다시 시도' }).click();
  await expect(app.getByRole('searchbox')).toBeVisible();
});
