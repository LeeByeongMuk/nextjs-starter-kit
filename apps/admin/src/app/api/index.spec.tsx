import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import {
  createServer,
  type IncomingHttpHeaders,
  type IncomingMessage,
  request,
  type Server,
} from 'node:http';

import { BoardWorkspaceSchema } from '@entities/board';
import { MemberSchema, sampleMembers } from '@entities/member';
import { PostSchema, samplePosts } from '@entities/post';
import { BoardFeedSchema, defaultBoard } from '@frontend-kit/core/board';
import {
  NOTICE_PAGE_SIZE,
  noticeListPath,
  NoticeListSchema,
  noticePath,
  NoticeSchema,
} from '@frontend-kit/core/notices';
import { jest } from '@jest/globals';
import { z } from 'zod';

import { createAdminApi } from './index';

const password = randomUUID();
const viewerPassword = randomUUID();
const member = {
  name: '회원 테스트',
  email: 'test.member@example.com',
  role: 'editor',
  status: 'active',
};
const post = {
  title: '안내문',
  body: '  **정기 점검**  ',
  category: 'notice',
  status: 'draft',
};
const version = { version: z.string().min(1) };
const memberRecord = MemberSchema.extend(version);
const postRecord = PostSchema.extend(version);
const page = z.object({
  total: z.int(),
  page: z.int(),
  revision: z.string().min(1),
});
const signedOut = { authenticated: false, expiresAt: null };
let server: Server;
let origin: string;

beforeEach(async () => {
  const api = await createAdminApi(password, viewerPassword);
  server = createServer((req, res) =>
    api(req, res, () => {
      res.statusCode = 418;
      res.end('null');
    })
  );
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string')
    throw new Error('서버 주소를 확인할 수 없습니다.');
  origin = 'http://127.0.0.1:' + address.port;
});

afterEach(async () => {
  jest.restoreAllMocks();
  server.close();
  await once(server, 'close');
});

interface Options {
  method?: string;
  cookie?: string;
  body?: unknown;
  headers?: IncomingHttpHeaders;
  raw?: string;
}

async function send(
  path: string,
  { method = 'GET', cookie, body, headers, raw }: Options = {}
) {
  const payload = raw ?? JSON.stringify(body);
  const req = request(origin + path, {
    method,
    headers: {
      ...(cookie && { cookie }),
      ...(method !== 'GET' && {
        origin,
        'X-Admin-Request': '1',
        'Content-Type': 'application/json',
      }),
      ...(payload &&
        !headers?.['transfer-encoding'] && {
          'content-length': Buffer.byteLength(payload),
        }),
      ...headers,
    },
  });
  const response = once(req, 'response');
  req.end(payload);
  const [res] = (await response) as [IncomingMessage];
  res.setEncoding('utf8');
  let text = '';
  for await (const chunk of res) text += chunk;
  if (path.startsWith('/api/'))
    expect(res.headers['cache-control']).toBe('no-store');
  return {
    status: res.statusCode,
    headers: res.headers,
    data: JSON.parse(text) as unknown,
  };
}

async function login(cookie?: string, role: 'admin' | 'viewer' = 'admin') {
  const result = await send('/api/session', {
    method: 'POST',
    cookie,
    body: { password: role === 'admin' ? password : viewerPassword },
  });
  expect(result.status).toBe(200);
  expect(result.data).toMatchObject({ authenticated: true, role });
  if (role === 'viewer') expect(result.data).not.toHaveProperty('draftScope');
  const [token, ...attributes] =
    result.headers['set-cookie']?.[0].split('; ') ?? [];
  expect(attributes).toEqual(
    expect.arrayContaining([
      'HttpOnly',
      'SameSite=Strict',
      'Path=/api',
      'Max-Age=1800',
    ])
  );
  expect(token.split('=')[0]).toBe('admin_session_' + new URL(origin).port);
  return token;
}

it('잘못된 운영자 설정을 시작 전에 거절하고 일반 경로를 넘긴다', async () => {
  for (const value of [
    '',
    ' '.repeat(12),
    password.slice(0, 11),
    password.repeat(4),
  ]) {
    await expect(createAdminApi(value)).rejects.toThrow(/ADMIN_PASSWORD/);
    await expect(createAdminApi(password, value)).rejects.toThrow(
      /ADMIN_VIEWER_PASSWORD/
    );
  }
  for (const same of [password, ' ' + password])
    await expect(createAdminApi(password, same)).rejects.toThrow(
      /ADMIN_VIEWER_PASSWORD/
    );
  await expect(createAdminApi(password)).resolves.toBeInstanceOf(Function);
  expect((await send('/members')).status).toBe(418);
});

it('읽기 전용 세션은 목록과 상세를 조회하며 쓰기와 역할 지정은 거절한다', async () => {
  expect(
    (
      await send('/api/session', {
        method: 'POST',
        body: { password: viewerPassword, role: 'admin' },
      })
    ).status
  ).toBe(400);
  const admin = await login();
  const cookie = await login(admin, 'viewer');
  expect((await send('/api/members', { cookie: admin })).status).toBe(401);
  const status = await send('/api/session', { cookie });
  expect(status.data).toEqual({
    authenticated: true,
    role: 'viewer',
    expiresAt: expect.any(Number),
  });
  for (const [name, body] of [
    ['members', member],
    ['posts', post],
  ] as const) {
    const path = '/api/' + name;
    const list = await send(path, { cookie });
    expect(list.status).toBe(200);
    const detail = path + '/1';
    const item = await send(detail, { cookie });
    expect(item.status).toBe(200);
    const current = z.object(version).parse(item.data);
    for (const [url, method, input] of [
      [path, 'POST', body],
      [detail, 'PUT', { ...body, ...current }],
      [detail, 'DELETE', current],
    ] as const) {
      expect(
        await send(url, {
          cookie,
          method,
          body: input,
          headers: { 'X-Admin-Role': 'admin' },
        })
      ).toMatchObject({ status: 403, data: { code: 'forbidden' } });
    }
    expect(
      (await send(path, { cookie, method: 'POST', raw: '{' })).status
    ).toBe(403);
    expect((await send(path, { cookie })).data).toEqual(list.data);
    expect((await send(detail, { cookie })).data).toEqual(item.data);
  }
  const next = await login(cookie);
  expect((await send('/api/posts', { cookie })).status).toBe(401);
  expect(
    (await send('/api/posts', { cookie: next, method: 'POST', body: post }))
      .status
  ).toBe(200);
  const viewer = await login(next, 'viewer');
  const logout = await send('/api/session', {
    cookie: viewer,
    method: 'DELETE',
  });
  expect(logout.data).toMatchObject(signedOut);
  expect((await send('/api/members', { cookie: viewer })).status).toBe(401);
});

it('세션이 없는 데이터 요청과 다른 출처의 요청을 차단한다', async () => {
  expect((await send('/api/session')).data).toEqual(signedOut);
  for (const path of ['/api/members', '/api/posts/1']) {
    expect((await send(path)).status).toBe(401);
    expect((await send(path, { method: 'POST' })).status).toBe(401);
  }
  const remote = 'https://example.com';
  expect(
    (await send('/api/session', { headers: { host: 'example.com' } })).status
  ).toBe(403);
  expect(
    (await send('/api/session', { headers: { origin: remote } })).status
  ).toBe(403);
  for (const headers of [
    { origin: remote },
    { origin: '' },
    { 'X-Admin-Request': '0' },
  ]) {
    expect(
      (
        await send('/api/session', {
          method: 'POST',
          headers,
          body: { password },
        })
      ).status
    ).toBe(403);
  }
});

it('세션을 회전하고 만료 또는 로그아웃된 쿠키의 재사용을 막는다', async () => {
  const first = await login();
  const second = await login(first);
  const other = await login();
  expect((await send('/api/members', { cookie: first })).status).toBe(401);
  const status = await send('/api/session', { cookie: second });
  const { expiresAt } = z
    .object({ authenticated: z.literal(true), expiresAt: z.int() })
    .parse(status.data);
  const previous = z
    .object({ expiresAt: z.int(), draftScope: z.uuidv4() })
    .parse((await send('/api/session', { cookie: other })).data);
  expect(status.data).toMatchObject({ draftScope: previous.draftScope });
  const logout = await send('/api/session', {
    method: 'DELETE',
    cookie: other,
  });
  expect(logout.data).toEqual({
    ...signedOut,
    revokedExpiresAt: previous.expiresAt,
  });
  expect(logout.headers['set-cookie']?.[0].split('; ')).toContain('Max-Age=0');
  expect((await send('/api/posts', { cookie: other })).status).toBe(401);
  expect((await send('/api/posts', { cookie: second })).status).toBe(200);
  jest.spyOn(Date, 'now').mockReturnValue(expiresAt);
  expect((await send('/api/posts', { cookie: second })).status).toBe(401);
  expect((await send('/api/session', { cookie: second })).data).toEqual(
    signedOut
  );
});

it('서버 폐기 전용 로그아웃은 이전 세션만 무효화하고 새 로그인 쿠키를 지우지 않는다', async () => {
  const first = await login();
  const newer = await login();
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await send('/api/session', {
      method: 'DELETE',
      cookie: first,
      headers: { 'X-Admin-Revoke-Only': '1' },
    });
    expect(result.status).toBe(200);
    expect(result.headers['set-cookie']).toBeUndefined();
    expect((await send('/api/session', { cookie: first })).data).toEqual(
      signedOut
    );
    expect((await send('/api/posts', { cookie: first })).status).toBe(401);
    expect((await send('/api/posts', { cookie: newer })).status).toBe(200);
  }
});

it('회원 요청의 본문을 받는 중 로그아웃하면 저장하지 않는다', async () => {
  const cookie = await login();
  const started = once(server, 'request');
  const pending = request(origin + '/api/members', {
    method: 'POST',
    headers: {
      origin,
      cookie,
      'X-Admin-Request': '1',
      'Content-Type': 'application/json',
    },
  });
  const response = once(pending, 'response');
  pending.flushHeaders();
  await started;
  try {
    await send('/api/session', { cookie, method: 'DELETE' });
  } finally {
    pending.end(JSON.stringify(member));
  }
  const [result] = (await response) as [IncomingMessage];
  result.resume();
  expect(result.statusCode).toBe(401);
  const list = await send('/api/members?q=test.member', {
    cookie: await login(),
  });
  expect(list.data).toMatchObject({ total: 0 });
});

it('로그인 실패 횟수를 제한하고 대기 시간이 지나면 다시 허용한다', async () => {
  for (let i = 0; i < 5; i++) {
    if (i === 4) await login(undefined, 'viewer');
    expect(
      (
        await send('/api/session', {
          method: 'POST',
          body: { password: randomUUID() },
        })
      ).status
    ).toBe(401);
  }
  const locked = await send('/api/session', {
    method: 'POST',
    body: { password },
  });
  expect(locked.status).toBe(429);
  expect(Number(locked.headers['retry-after'])).toBeGreaterThan(0);
  jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 61_000);
  await login();

  const attempts = await Promise.all(
    Array.from({ length: 6 }, () =>
      send('/api/session', {
        method: 'POST',
        body: { password: randomUUID() },
      })
    )
  );
  expect(attempts.filter(attempt => attempt.status === 401)).toHaveLength(5);
  expect(attempts.filter(attempt => attempt.status === 429)).toHaveLength(1);
});

it('과도한 본문, 깨진 JSON, 추가 필드와 허용되지 않은 메서드를 거절한다', async () => {
  const cookie = await login();
  const create = (options: Options) =>
    send('/api/posts', { cookie, method: 'POST', ...options });
  expect((await create({ raw: '{' })).status).toBe(400);
  expect((await create({ raw: '가'.repeat(50_000) })).status).toBe(413);
  expect(
    (
      await create({
        raw: '가'.repeat(50_000),
        headers: { 'transfer-encoding': 'chunked' },
      })
    ).status
  ).toBe(413);
  expect(
    (await create({ body: post, headers: { 'Content-Type': 'text/plain' } }))
      .status
  ).toBe(415);
  expect(
    (await create({ body: { ...post, author: '임의 변경' } })).status
  ).toBe(400);
  expect((await create({ body: { ...post, body: ' ' } })).status).toBe(400);
  expect(
    (await send('/api/members/1', { cookie, method: 'DELETE' })).status
  ).toBe(405);
  expect((await send('/api/unknown', { cookie })).status).toBe(404);
});

it('회원 검색과 복합 필터, 한글 이름 정렬을 페이지 분할 전에 처리한다', async () => {
  const cookie = await login();
  const schema = page.extend({ items: memberRecord.array() });
  const list = async (query: string) =>
    schema.parse((await send('/api/members?' + query, { cookie })).data);
  const first = await list('sort=-name');
  const second = await list('sort=-name&page=2');
  const last = await list('page=9007199254740991');
  expect(first.total).toBe(sampleMembers.length);
  expect(first.items).toHaveLength(8);
  expect(second.revision).toBe(first.revision);
  expect(last.page).toBe(Math.ceil(first.total / 8));
  const expected = sampleMembers
    .map(item => item.name)
    .sort((a, b) => b.localeCompare(a, 'ko'));
  expect([...first.items, ...second.items].map(item => item.name)).toEqual(
    expected.slice(0, 16)
  );
  const found = await list('q=SEOYUN&role=editor&status=active');
  expect(found.total).toBe(1);
  expect(found.items[0].id).toBe('1');
  expect(await list('q=SEOYUN&role=admin&page=3')).toMatchObject({
    total: 0,
    items: [],
    page: 1,
  });
  for (const query of [
    'sort=constructor',
    'page=9007199254740992',
    'page=0',
    'page=1&page=2',
    'status=draft',
    'q=' + 'x'.repeat(201),
    'category=guide',
  ]) {
    expect((await send('/api/members?' + query, { cookie })).status).toBe(400);
  }
});

it('회원 등록 후 중복 이메일과 동시 수정을 검증하고 다른 브라우저에 변경을 제공한다', async () => {
  const cookie = await login();
  const other = await login();
  const create = (body: unknown) =>
    send('/api/members', { method: 'POST', cookie, body });
  expect((await create({ ...member, email: 'wrong' })).status).toBe(400);
  const created = memberRecord.parse((await create(member)).data);
  const duplicate = await create({
    ...member,
    email: member.email.toUpperCase(),
  });
  expect(duplicate).toMatchObject({ status: 409, data: { code: 'duplicate' } });
  const path = '/api/members/' + created.id;
  expect((await send(path, { cookie: other })).data).toEqual(created);
  const body = { ...member, version: created.version, status: 'suspended' };
  const update = (session: string) =>
    send(path, { cookie: session, method: 'PUT', body });
  const responses = await Promise.all([update(cookie), update(other)]);
  expect(responses.map(item => item.status).sort()).toEqual([200, 409]);
  expect(responses.find(item => item.status === 409)?.data).toEqual({
    code: 'stale',
  });
  const updated = memberRecord.parse(
    (await send(path, { cookie: other })).data
  );
  expect(updated.status).toBe('suspended');
  expect(updated.version).not.toBe(created.version);
  expect(updated.joinedAt).toBe(created.joinedAt);
});

it('회원 등록 재시도와 다른 요청의 이메일 중복을 구분한다', async () => {
  const cookie = await login();
  const input = { ...member, requestId: randomUUID() };
  const create = (body: unknown) =>
    send('/api/members', { method: 'POST', cookie, body });
  const list = async () =>
    page.parse((await send('/api/members', { cookie })).data);
  expect((await create({ ...input, requestId: 'invalid' })).status).toBe(400);
  const [first, retry] = await Promise.all([create(input), create(input)]);
  const saved = memberRecord.parse(first.data);
  expect(first.data).not.toHaveProperty('requestId');
  expect(retry).toMatchObject({ status: 200, data: first.data });
  const after = await list();
  expect(after.total).toBe(sampleMembers.length + 1);
  expect((await create(input)).data).toEqual(first.data);
  expect(await create({ ...input, requestId: randomUUID() })).toMatchObject({
    status: 409,
    data: { code: 'duplicate' },
  });
  expect(await create({ ...input, email: 'new@example.com' })).toMatchObject({
    status: 409,
    data: { code: 'stale' },
  });
  expect(await list()).toEqual(after);
  const update = (body: unknown) =>
    send('/api/members/' + saved.id, { method: 'PUT', cookie, body });
  expect((await update({ ...input, version: saved.version })).status).toBe(400);
  expect((await update({ ...member, version: saved.version })).status).toBe(
    200
  );
  expect(await create(input)).toMatchObject({
    status: 409,
    data: { code: 'stale' },
  });
});

it('같은 등록을 재시도하면 처음 만든 게시글만 반환하고 목록 버전을 유지한다', async () => {
  const cookie = await login();
  const requestId = randomUUID();
  const create = (body: unknown) =>
    send('/api/posts', { method: 'POST', cookie, body });
  const list = async () =>
    page.parse((await send('/api/posts', { cookie })).data);
  expect((await create({ ...post, requestId: 'invalid' })).status).toBe(400);
  const input = { ...post, requestId };
  const [first, retry] = await Promise.all([create(input), create(input)]);
  const saved = postRecord.parse(first.data);
  expect(retry.data).toEqual(first.data);
  expect(first.data).not.toHaveProperty('requestId');
  const after = await list();
  expect(after.total).toBe(samplePosts.length + 1);
  expect((await create(input)).data).toEqual(first.data);
  expect((await create({ ...input, title: '다른 제목' })).status).toBe(409);
  expect(await list()).toEqual(after);
  const path = '/api/posts/' + saved.id;
  const update = { ...post, version: saved.version, title: '수정한 제목' };
  const changed = postRecord.parse(
    (await send(path, { cookie, method: 'PUT', body: update })).data
  );
  expect((await create(input)).status).toBe(409);
  await send(path, {
    method: 'DELETE',
    cookie,
    body: { version: changed.version },
  });
  expect((await create(input)).status).toBe(404);
  expect((await list()).total).toBe(samplePosts.length);
  const fresh = await create({ ...post, requestId: randomUUID() });
  expect(postRecord.parse(fresh.data).id).not.toBe(saved.id);
});

it('게시글 작성, 수정, 삭제 시 버전과 목록 변경을 분리하고 오래된 삭제를 차단한다', async () => {
  const cookie = await login();
  const other = await login();
  const posts = async (query = '') =>
    page
      .extend({ items: postRecord.array() })
      .parse((await send('/api/posts' + query, { cookie: other })).data);
  const original = await posts();
  const before = page.parse((await send('/api/members', { cookie })).data);
  expect(original.total).toBe(samplePosts.length);
  expect(original.items).toHaveLength(8);
  const created = postRecord.parse(
    (await send('/api/posts', { cookie, method: 'POST', body: post })).data
  );
  const found = await posts(
    '?category=notice&status=draft&q=' +
      encodeURIComponent('정기 점검') +
      '&sort=-updatedAt'
  );
  expect(found.items).toContainEqual(created);
  expect(found.revision).not.toBe(original.revision);
  const path = '/api/posts/' + created.id;
  const body = { ...post, title: '수정', version: created.version };
  const updated = postRecord.parse(
    (await send(path, { method: 'PUT', cookie, body })).data
  );
  expect(updated.author).toBe(created.author);
  expect(updated.body).toBe(post.body);
  expect((await send(path, { cookie: other })).data).toEqual(updated);
  const remove = (version: string) =>
    send(path, { method: 'DELETE', cookie: other, body: { version } });
  expect(await remove(created.version)).toMatchObject({
    status: 409,
    data: { code: 'stale' },
  });
  expect(await remove(updated.version)).toMatchObject({
    status: 200,
    data: { id: updated.id },
  });
  expect(await send(path, { cookie })).toMatchObject({
    status: 404,
    data: { code: 'missing' },
  });
  expect((await posts()).total).toBe(original.total);
  expect(
    page.parse((await send('/api/members', { cookie })).data).revision
  ).toBe(before.revision);
});

it('편집·이력은 관리자만 접근하고 초안과 게시본은 별도로 변경한다', async () => {
  const editor = '/api/board/editor';
  const read = async () =>
    BoardFeedSchema.parse((await send('/api/board')).data);
  const guest = await send(editor);
  expect(guest.status).toBe(401);
  const viewer = await login(undefined, 'viewer');
  expect((await send(editor, { cookie: viewer })).status).toBe(403);
  expect(
    (await send(editor, { cookie: viewer, method: 'PUT', body: {} })).status
  ).toBe(403);
  const cookie = await login();
  const load = async () =>
    BoardWorkspaceSchema.parse((await send(editor, { cookie })).data);
  const put = (body: unknown) => send(editor, { cookie, method: 'PUT', body });
  expect((await send(editor + '?draft=1', { cookie })).status).toBe(400);
  expect((await send(editor, { cookie, method: 'DELETE' })).status).toBe(405);
  const initial = await load();
  const layout = { ...initial.draft, title: '점검 일정' };
  const save = { action: 'save', version: initial.version, layout };
  expect(
    (await put({ ...save, layout: { ...layout, blocks: [] } })).status
  ).toBe(400);
  expect((await put({ ...save, actor: 'admin' })).status).toBe(400);
  const saved = BoardWorkspaceSchema.parse((await put(save)).data);
  expect(saved.draft).toEqual(layout);
  expect(saved.version).not.toBe(initial.version);
  expect(await read()).toMatchObject(defaultBoard);
  expect((await put({ ...save, action: 'publish' })).status).toBe(409);
  const publish = { ...save, action: 'publish', version: saved.version };
  const results = await Promise.all([put(publish), put(publish)]);
  expect(results.map(item => item.status).sort()).toEqual([200, 409]);
  const published = await load();
  expect(await read()).toMatchObject({ revision: 1, layout });
  const restore = {
    action: 'restore',
    revision: 0,
    version: published.version,
  };
  expect((await put({ ...restore, revision: 99 })).status).toBe(409);
  const restored = BoardWorkspaceSchema.parse((await put(restore)).data);
  expect(restored.draft).toEqual(defaultBoard.layout);
  expect(await read()).toMatchObject({ revision: 1, layout });
  expect(
    (
      await put({
        ...publish,
        version: restored.version,
        layout: restored.draft,
      })
    ).status
  ).toBe(200);
  expect(await read()).toMatchObject({
    revision: 2,
    layout: defaultBoard.layout,
  });
});

it('공지 홈에는 게시한 구성과 공개 요약만 담고 조회만 허용한다', async () => {
  const result = await send('/api/board');
  expect(result.status).toBe(200);
  expect(result.headers['set-cookie']).toBeUndefined();
  expect(BoardFeedSchema.parse(result.data)).toEqual({
    ...defaultBoard,
    notices: (await send('/api/notices')).data,
  });
  expect((await send('/api/board?draft=1')).status).toBe(400);
  expect((await send('/api/board', { method: 'PUT' })).status).toBe(405);
});

it('공개 공지는 세션 없이 읽고 변경 요청·관리 필드·다른 출처를 거부한다', async () => {
  const list = await send('/api/notices');
  expect(list.status).toBe(200);
  expect(list.headers['set-cookie']).toBeUndefined();
  const visible = samplePosts.filter(
    item => item.category === 'notice' && item.status === 'published'
  );
  const published = NoticeListSchema.parse(list.data);
  expect(published.total).toBe(visible.length);
  expect(published.items).toEqual(
    visible
      .slice(0, NOTICE_PAGE_SIZE)
      .map(({ id, title, updatedAt }) => ({ id, title, updatedAt }))
  );
  for (const item of samplePosts) {
    const result = await send(noticePath(item.id));
    if (visible.includes(item)) {
      expect(result.status).toBe(200);
      expect(NoticeSchema.parse(result.data)).toEqual({
        id: item.id,
        title: item.title,
        body: item.body,
        updatedAt: item.updatedAt,
      });
    } else {
      expect(result.status).toBe(404);
      expect(result.data).toEqual({ code: 'missing' });
    }
  }
  for (const path of ['/api/notices', '/api/notices/1']) {
    expect(
      (await send(path, { headers: { origin: 'https://example.com' } })).status
    ).toBe(403);
    for (const method of ['POST', 'PUT', 'DELETE'])
      expect((await send(path, { method })).status).toBe(405);
  }
  for (const query of [
    '?page=0',
    '?page=1&page=2',
    '?page=-1',
    '?page=1.1',
    '?page=01',
    '?page=9007199254740992',
    '?status=draft',
    '?category=guide',
    '/1?page=1',
  ])
    expect((await send('/api/notices' + query)).status).toBe(400);
  for (const suffix of ['unknown', '1%2F2', 'a'.repeat(129), 'a/b'])
    expect((await send('/api/notices/' + suffix)).status).toBe(404);
});

it('게시글의 등록, 공개, 분류 변경, 비공개와 삭제를 즉시 반영한다', async () => {
  const cookie = await login();
  const list = async () =>
    NoticeListSchema.parse((await send('/api/notices')).data);
  const original = await list();
  const saved = postRecord.parse(
    (await send('/api/posts', { cookie, method: 'POST', body: post })).data
  );
  const path = noticePath(saved.id);
  const edit = async (
    status: string,
    category = 'notice',
    title = post.title
  ) => {
    const body = { ...post, category, status, title, version: saved.version };
    const result = await send('/api/posts/' + saved.id, {
      cookie,
      method: 'PUT',
      body,
    });
    expect(result.status).toBe(200);
    saved.version = postRecord.parse(result.data).version;
  };
  expect(await list()).toEqual(original);
  expect((await send(path)).status).toBe(404);
  await edit('published');
  expect((await list()).total).toBe(original.total + 1);
  expect(NoticeSchema.parse((await send(path)).data).body).toBe(post.body);
  await edit('published', 'notice', '수정한 안내문');
  expect(NoticeSchema.parse((await send(path)).data).title).toBe(
    '수정한 안내문'
  );
  await edit('published', 'guide');
  expect(await list()).toEqual(original);
  expect((await send(path, { cookie })).status).toBe(404);
  await edit('draft');
  expect((await send(path)).status).toBe(404);
  await edit('published');
  expect(
    (
      await send('/api/posts/' + saved.id, {
        cookie,
        method: 'DELETE',
        body: { version: saved.version },
      })
    ).status
  ).toBe(200);
  expect((await send(path)).status).toBe(404);
  expect(await list()).toEqual(original);
});

it('공지 페이지를 공개 행에만 적용하고 끝을 넘으면 보정한다', async () => {
  const cookie = await login();
  const list = async (page: number) =>
    NoticeListSchema.parse((await send(noticeListPath(page))).data);
  const initial = await list(1);
  for (let i = 0; i < NOTICE_PAGE_SIZE + 1; i++) {
    const body = { ...post, title: '점검 ' + i, status: 'published' };
    expect(
      (await send('/api/posts', { cookie, method: 'POST', body })).status
    ).toBe(200);
  }
  const first = await list(1);
  const last = await list(999);
  expect(first.total).toBe(initial.total + NOTICE_PAGE_SIZE + 1);
  expect(first.items).toHaveLength(NOTICE_PAGE_SIZE);
  expect(first.items[0].title).toBe('점검 ' + NOTICE_PAGE_SIZE);
  expect(last.page).toBe(Math.ceil(first.total / NOTICE_PAGE_SIZE));
  expect(last).toEqual(await list(last.page));
  expect(
    last.items.every(row => !first.items.some(item => item.id === row.id))
  ).toBe(true);
});
