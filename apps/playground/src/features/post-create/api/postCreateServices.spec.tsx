import { server } from '@shared/api/mocks/testServer';
import { TOKEN_KEY } from '@shared/config/auth';
import { getHandlerURI } from '@shared/lib/url';
import { http, HttpResponse } from 'msw/http';
import { cookies } from 'next/headers';
import { ZodError } from 'zod';

import { fetchCreatePost } from './postCreateServices';

jest.mock('next/headers', () => ({ cookies: jest.fn() }));

const post = {
  user_id: '1',
  type: 'free',
  title: '제목',
  contents: '<p>본문</p>',
  is_open: true,
} as const;

describe('게시글 등록 서버 액션', () => {
  const respond = (id: unknown) =>
    server.use(
      http.post(getHandlerURI('/api/posts'), () =>
        HttpResponse.json({ ok: true, message: 'success', data: { id } })
      )
    );

  beforeEach(() => {
    jest.mocked(cookies).mockResolvedValue({
      get: (key: string) =>
        key === TOKEN_KEY ? { name: key, value: 'test-token' } : undefined,
    } as Awaited<ReturnType<typeof cookies>>);
  });

  test('계정 식별자는 API에 보내지 않고 등록한 글의 식별자를 전달한다', async () => {
    const save = jest.fn();
    server.use(
      http.post(getHandlerURI('/api/posts'), async ({ request }) => {
        save(await request.json(), request.headers.get('Authorization'));
        return HttpResponse.json({
          ok: true,
          message: 'success',
          data: { id: 7 },
        });
      })
    );

    await expect(fetchCreatePost(post)).resolves.toEqual({
      ok: true,
      message: 'success',
      data: { id: 7 },
    });
    const { user_id: _userId, ...body } = post;
    expect(save).toHaveBeenCalledWith(body, 'test-token');
  });

  test('제출한 계정이 없으면 API 조회 전에 거절한다', async () => {
    jest.mocked(cookies).mockClear();
    await expect(fetchCreatePost({ ...post, user_id: '' })).rejects.toThrow();
    expect(cookies).not.toHaveBeenCalled();
  });

  test.each([0.5, 0, '7'])(
    '상세 화면 경로로 쓸 수 없는 식별자 %p는 등록 결과로 전달하지 않는다',
    async id => {
      respond(id);

      await expect(fetchCreatePost(post)).rejects.toBeInstanceOf(ZodError);
    }
  );
});
