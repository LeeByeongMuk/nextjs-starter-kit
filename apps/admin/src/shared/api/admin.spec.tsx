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

test.each(['응답 전', '본문 수신 중'])(
  '조회 %s에 시간 제한을 넘기면 취소 이유를 유지하고 재요청하지 않는다',
  async phase => {
    const timeout = new AbortController();
    const caller = new AbortController();
    const reason = new DOMException('조회 시간 초과', 'TimeoutError');
    jest.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(timeout.signal);
    const fetchApi = jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => {
        const abort = () => {
          timeout.abort(reason);
          throw new Error('연결이 끊겼습니다.');
        };
        if (phase === '응답 전') return abort();
        const response = Response.json({});
        jest.spyOn(response, 'json').mockImplementation(async () => abort());
        return response;
      });
    await expect(
      requestAdmin('/posts/1', { signal: caller.signal })
    ).rejects.toBe(reason);
    expect(AbortSignal.timeout).toHaveBeenCalledWith(15_000);
    expect(fetchApi.mock.calls[0][1]?.signal?.reason).toBe(reason);
    expect(caller.signal.aborted).toBe(false);
    expect(fetchApi).toHaveBeenCalledTimes(1);
  }
);

test('조회 취소가 먼저면 시간 제한이나 뒤늦은 미인증 응답이 세션에 영향을 주지 않는다', async () => {
  const caller = new AbortController();
  const timeout = new AbortController();
  jest.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal);
  jest.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    caller.abort();
    timeout.abort();
    return Response.json({}, { status: 401 });
  });
  const expire = jest.fn();
  const stop = watchUnauthorized(expire);
  try {
    await expect(
      requestAdmin('/members', { signal: caller.signal })
    ).rejects.toBe(caller.signal.reason);
    expect(expire).not.toHaveBeenCalled();
  } finally {
    stop();
  }
});

test.each(['POST', 'PUT', 'DELETE'])(
  '%s 요청에는 조회 시간 제한을 적용하지 않는다',
  async method => {
    const timeout = jest.spyOn(AbortSignal, 'timeout');
    const { signal } = new AbortController();
    const send = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json({}));
    await requestAdmin('/posts', { method, signal });
    expect(send.mock.calls[0][1]?.signal).toBe(signal);
    expect(timeout).not.toHaveBeenCalled();
  }
);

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
