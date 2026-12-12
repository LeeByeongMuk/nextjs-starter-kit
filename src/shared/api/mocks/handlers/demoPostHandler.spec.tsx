import { getHandlerURI } from '@shared/lib/url';

import postData from '../data/post.json';
import { server } from '../testServer';
import { demoHandlers } from './index';

const request = (suffix: string, headers?: HeadersInit) =>
  fetch(getHandlerURI(`/api/posts${suffix}`), { headers });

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
  beforeEach(() => server.use(...demoHandlers));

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
    await expect(
      readPosts('/2', { Authorization: '<demo-token>' })
    ).resolves.toMatchObject({ data: { is_editable: true } });
  });

  test.each(['/99', '/99/edit'])(
    '없는 글은 404로 응답한다 (%s)',
    async path => {
      expect((await request(path)).status).toBe(404);
    }
  );
});
