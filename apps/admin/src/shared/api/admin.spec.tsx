import { jest } from '@jest/globals';

import { isApiMode, requestAdmin, watchUnauthorized } from './admin';

afterEach(() => jest.restoreAllMocks());

test('기본 모드는 브라우저 저장을 사용하고 서버 요청은 같은 출처에서 캐시 없이 전송한다', async () => {
  expect(isApiMode()).toBe(false);
  const fetchApi = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(Response.json({ total: 0 }));
  await expect(requestAdmin('/members?page=2')).resolves.toEqual({ total: 0 });
  const [url, options] = fetchApi.mock.calls[0];
  expect(url).toBe('/api/members?page=2');
  expect(options).toMatchObject({
    mode: 'same-origin',
    credentials: 'same-origin',
    cache: 'no-store',
  });
  const headers = new Headers(options?.headers);
  expect(headers.get('X-Admin-Request')).toBe('1');
  expect(headers.has('Content-Type')).toBe(false);
});

test('JSON 변경 요청의 충돌 코드를 보존한다', async () => {
  const fetchApi = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(Response.json({ code: 'STALE' }, { status: 409 }));
  await expect(
    requestAdmin('/posts/1', { method: 'PUT', body: '{}' })
  ).rejects.toMatchObject({ status: 409, code: 'STALE' });
  expect(
    new Headers(fetchApi.mock.calls[0][1]?.headers).get('content-type')
  ).toBe('application/json');
});

test('HTML과 깨진 JSON 및 네트워크 오류는 응답 원문 없이 거절한다', async () => {
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response('<html/>'))
    .mockResolvedValueOnce(
      new Response('{', { headers: { 'content-type': 'application/json' } })
    )
    .mockRejectedValueOnce(new Error());
  await expect(requestAdmin('/posts')).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
  });
  await expect(requestAdmin('/posts')).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
  });
  await expect(requestAdmin('/posts')).rejects.toMatchObject({
    code: 'NETWORK_ERROR',
  });
});

test('로그인 실패와 이전 세션에서 보낸 요청은 새 세션을 만료시키지 않는다', async () => {
  const failed = () => Response.json({}, { status: 401 });
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(failed())
    .mockResolvedValueOnce(failed());
  const expire = jest.fn();
  const unsubscribe = watchUnauthorized(expire);
  await expect(requestAdmin('/session')).rejects.toMatchObject({ status: 401 });
  const old = requestAdmin('/posts');
  unsubscribe();
  const next = jest.fn();
  const stop = watchUnauthorized(next);
  await expect(old).rejects.toMatchObject({ status: 401 });
  stop();
  expect(expire).not.toHaveBeenCalled();
  expect(next).not.toHaveBeenCalled();
});
