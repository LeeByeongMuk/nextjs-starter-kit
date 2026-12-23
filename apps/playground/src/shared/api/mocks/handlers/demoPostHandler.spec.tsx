import { getHandlerURI } from '@shared/lib/url';

import postData from '../data/post.json';
import { server } from '../testServer';
import { createDemoHandlers, mockHandlers } from './index';

let auth: { Authorization: string };
const input = {
  title: '새로운 글',
  type: 'free',
  contents: '<p>입력한 본문입니다.</p>',
  is_open: true,
};
const request = (suffix: string, headers?: HeadersInit) =>
  fetch(getHandlerURI(`/api/posts${suffix}`), { headers });

const write = (
  method: string,
  suffix: string,
  body?: unknown,
  headers: HeadersInit = auth
) =>
  fetch(getHandlerURI(`/api/posts${suffix}`), {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

async function readPosts(suffix = '', headers?: HeadersInit) {
  const response = await request(suffix, headers);
  expect(response.status).toBe(200);
  return response.json();
}

test('Jest 기본 핸들러는 검색 조건과 무관하게 고정된 목록을 반환한다', async () => {
  await expect(readPosts('?type=faq&q=검색&page=2')).resolves.toEqual(
    postData.getAll
  );
});

describe('개발 서버 게시글 조회', () => {
  beforeEach(() => {
    server.use(...mockHandlers);
    auth = { Authorization: '<demo-token>' };
  });

  test('페이지마다 글이 겹치지 않고 전체 개수와 마지막 페이지가 같다', async () => {
    await expect(readPosts()).resolves.toMatchObject({
      data: [{ id: 1 }, { id: 2 }, { id: 3 }],
      meta: { current_page: 1, last_page: 2, total: 5 },
    });
    await expect(readPosts('?page=2&type=&q=')).resolves.toMatchObject({
      data: [{ id: 4 }, { id: 5 }],
      meta: { current_page: 2, last_page: 2, total: 5 },
    });
  });

  test.each([
    ['type=notice', [{ id: 1 }, { id: 5 }]],
    ['q=로그인', [{ id: 1 }, { id: 2 }]],
    ['q=로그인&type=faq', [{ id: 2 }]],
    ['q=검색', [{ id: 4 }]],
    ['q=+api+', [{ id: 5 }]],
    ['type=free&q=로그인', []],
  ])('분류와 제목·본문 검색 후에 페이지를 나눈다 (%s)', async (query, data) => {
    await expect(readPosts(`?${query}`)).resolves.toMatchObject({
      data,
      meta: {
        current_page: 1,
        last_page: data.length ? 1 : 0,
        total: data.length,
      },
    });
  });

  test('범위 밖의 페이지는 빈 목록과 이동할 마지막 페이지를 반환한다', async () => {
    await expect(readPosts('?page=2&type=faq')).resolves.toEqual({
      data: [],
      meta: { current_page: 2, last_page: 1, total: 2 },
    });
  });

  test('지원하지 않는 분류와 페이지는 전체 목록의 첫 페이지로 바꾼다', async () => {
    await expect(readPosts('?page=1.5&type=other')).resolves.toEqual(
      await readPosts()
    );
  });

  test.each(['/4', '/4/edit'])(
    '목록에서 선택한 글을 조회한다 (%s)',
    async path => {
      await expect(readPosts(path)).resolves.toMatchObject({
        data: {
          id: 4,
          title: '검색과 분류 살펴보기',
          type: 'faq',
          contents: expect.stringContaining('FAQ'),
        },
      });
    }
  );

  test('상세 조회에 인증 헤더가 있을 때만 편집 가능으로 표시한다', async () => {
    await expect(readPosts('/2')).resolves.toMatchObject({
      data: { is_editable: false },
    });
    await expect(readPosts('/2', auth)).resolves.toMatchObject({
      data: { is_editable: true },
    });
  });

  test('독립 mock 서버는 등록 결과를 저장하지 않는다', async () => {
    const response = await write('POST', '', input);
    await expect(response.json()).resolves.toEqual(postData.create);
    await expect(readPosts()).resolves.toMatchObject({ meta: { total: 5 } });
  });

  test.each(['/99', '/99/edit'])(
    '없는 글은 404로 응답한다 (%s)',
    async path => {
      expect((await request(path)).status).toBe(404);
    }
  );
});

describe('실행 중인 데모의 게시글 변경', () => {
  async function startDemo() {
    server.use(...createDemoHandlers());
    const response = await fetch(getHandlerURI('/api/users/signin'), {
      method: 'POST',
    });
    auth = { Authorization: (await response.json()).data.access_token };
  }

  beforeEach(startDemo);

  test('데모 계정은 현재 실행에서 로그인한 토큰으로만 조회한다', async () => {
    const previous = auth;
    await startDemo();
    const account = (headers: HeadersInit) =>
      fetch(getHandlerURI('/api/users'), { headers });
    expect((await account(auth)).status).toBe(200);
    expect((await account(previous)).status).toBe(401);
  });

  test('이전 실행의 토큰과 임의의 토큰으로는 비공개 글을 보거나 글을 변경할 수 없다', async () => {
    const previous = auth;
    await startDemo();
    await write('POST', '', { ...input, is_open: false });
    expect((await request('/6', auth)).status).toBe(200);

    for (const headers of [previous, { Authorization: '<invalid-token>' }]) {
      await expect(readPosts('', headers)).resolves.toMatchObject({
        meta: { total: 5 },
      });
      expect((await request('/6', headers)).status).toBe(404);
      await expect(readPosts('/1', headers)).resolves.toMatchObject({
        data: { is_editable: false },
      });
      expect((await request('/1/edit', headers)).status).toBe(401);
      expect((await write('POST', '', input, headers)).status).toBe(401);
      expect((await write('PUT', '/1', input, headers)).status).toBe(401);
      expect((await write('DELETE', '/1', undefined, headers)).status).toBe(
        401
      );
    }
  });

  test('본문 검색은 문자 참조와 인라인 서식을 읽고 속성이나 숨은 코드는 무시한다', async () => {
    await write('POST', '', {
      ...input,
      contents:
        '<p title="문구 > 속성값">커피 &amp; <strong>차</strong></p><style>스타일값</style><script>코드값</script>',
    });
    await expect(
      readPosts('?q=' + encodeURIComponent('커피 & 차'))
    ).resolves.toMatchObject({
      data: [{ id: 6 }],
    });
    for (const q of ['속성값', '스타일값', '코드값']) {
      await expect(readPosts(`?q=${q}`)).resolves.toMatchObject({ data: [] });
    }
  });

  test('등록·수정·삭제가 검색과 상세·편집 조회에 반영되고 삭제한 ID는 재사용하지 않는다', async () => {
    const created = await write('POST', '', { ...input, id: 1, user_id: 99 });
    expect(created.status).toBe(201);
    await expect(created.json()).resolves.toEqual({ data: { id: 6 } });
    await expect(readPosts('?q=입력한')).resolves.toMatchObject({
      data: [{ id: 6, title: input.title }],
      meta: { total: 1 },
    });
    const updated = { ...input, title: '바꾼 제목', type: null };
    expect((await write('PUT', '/6', updated)).status).toBe(200);
    await expect(readPosts('/6')).resolves.toMatchObject({
      data: { ...updated, id: 6, is_editable: false },
    });
    await expect(readPosts('/6/edit', auth)).resolves.toMatchObject({
      data: { ...updated, id: 6 },
    });
    await expect(readPosts('?q=바꾼')).resolves.toMatchObject({
      data: [{ id: 6, type: null }],
    });
    expect((await write('DELETE', '/6')).status).toBe(200);
    expect((await request('/6', auth)).status).toBe(404);
    expect((await request('/6/edit', auth)).status).toBe(404);
    await expect(readPosts('?q=바꾼')).resolves.toMatchObject({ data: [] });
    const next = await write('POST', '', input);
    await expect(next.json()).resolves.toEqual({ data: { id: 7 } });
  });

  test('비공개 글은 비로그인 목록, 검색 건수, 상세에서 제외한다', async () => {
    await write('POST', '', { ...input, is_open: false });
    await expect(readPosts()).resolves.toMatchObject({ meta: { total: 5 } });
    await expect(readPosts('?q=입력한')).resolves.toMatchObject({
      data: [],
      meta: { total: 0 },
    });
    expect((await request('/6')).status).toBe(404);
    await expect(readPosts('?q=입력한', auth)).resolves.toMatchObject({
      data: [{ id: 6 }],
    });
    await expect(readPosts('/6', auth)).resolves.toMatchObject({
      data: { is_editable: true, is_open: false },
    });
    await write('PUT', '/6', input);
    await expect(readPosts('/6')).resolves.toMatchObject({ data: input });
  });

  test.each([
    ['POST', ''],
    ['PUT', '/1'],
    ['DELETE', '/1'],
    ['GET', '/1/edit'],
  ])('인증 헤더가 없는 %s %s는 거절한다', async (method, path) => {
    const response = await write(
      method,
      path,
      method === 'GET' ? undefined : input,
      {}
    );
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ ok: false });
  });

  test.each([
    { title: ' ' },
    { type: 'legacy' },
    { is_open: 'false' },
    { contents: null },
  ])('잘못된 입력은 글에 반영하지 않는다 (%p)', async invalid => {
    const before = await readPosts('/1');
    const response = await write('PUT', '/1', { ...input, ...invalid });
    expect(response.status).toBe(400);
    await expect(readPosts('/1')).resolves.toEqual(before);
  });

  test('데모를 새로 시작하면 예제 글과 ID가 초기 상태로 돌아온다', async () => {
    const before = await readPosts('/1');
    await write('PUT', '/1', input);
    await write('POST', '', input);
    await startDemo();
    await expect(readPosts('/1')).resolves.toEqual(before);
    expect((await request('/6')).status).toBe(404);
    const created = await write('POST', '', input);
    await expect(created.json()).resolves.toEqual({ data: { id: 6 } });
  });

  test('예제 포함 30건까지 등록하고 한도에서도 수정·삭제할 수 있다', async () => {
    for (let index = 5; index < 30; index++) {
      expect((await write('POST', '', input)).status).toBe(201);
    }
    expect((await write('POST', '', input)).status).toBe(409);
    expect((await write('PUT', '/1', input)).status).toBe(200);
    expect((await write('DELETE', '/1')).status).toBe(200);
    expect((await write('POST', '', input)).status).toBe(201);
    await expect(readPosts()).resolves.toMatchObject({ meta: { total: 30 } });
  });
});
