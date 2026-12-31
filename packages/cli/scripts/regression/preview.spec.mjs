import { waitForPreview } from './preview.mjs';

const url = 'http://127.0.0.1:12345/a2ui';
const running = () => false;

function failure(code) {
  return new TypeError('fetch failed', { cause: { code } });
}

afterEach(() => import.meta.jest.restoreAllMocks());

test.each(['ECONNRESET', 'ECONNREFUSED', 'TimeoutError'])(
  '서버를 시작하는 동안 %s 뒤 정상 응답이 올 때까지 기다린다',
  async code => {
    const problem =
      code === 'TimeoutError'
        ? new DOMException('timed out', code)
        : failure(code);
    const response = new Response('preview');
    const request = import.meta.jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(problem)
      .mockResolvedValue(response);

    await waitForPreview(url, running);

    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenLastCalledWith(
      url,
      expect.objectContaining({ redirect: 'error' })
    );
    expect(response.bodyUsed).toBe(true);
  }
);

test('연결이 끊겨도 이미 종료한 서버에는 재접속하지 않는다', async () => {
  const request = import.meta.jest
    .spyOn(globalThis, 'fetch')
    .mockRejectedValue(failure('ECONNRESET'));
  await expect(
    waitForPreview(url, () => request.mock.calls.length > 0)
  ).rejects.toThrow('미리보기 서버를 시작하지 못했습니다.');
  expect(request).toHaveBeenCalledTimes(1);
});

test('계속 연결이 초기화돼도 전체 시작 제한 시간을 갱신하지 않는다', async () => {
  let elapsed = 0;
  import.meta.jest.spyOn(Date, 'now').mockImplementation(() => elapsed);
  const request = import.meta.jest
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => {
      elapsed += 45000;
      throw failure('ECONNRESET');
    });
  await expect(waitForPreview(url, running)).rejects.toThrow(
    '미리보기 서버를 시작하지 못했습니다.'
  );
  expect(request).toHaveBeenCalledTimes(1);
});

test('HTTP 오류와 그 밖의 네트워크 오류는 즉시 알린다', async () => {
  const error = failure('EACCES');
  const request = import.meta.jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response('not ready', { status: 503 }))
    .mockRejectedValue(error);
  await expect(waitForPreview(url, running)).rejects.toThrow('응답 503');
  await expect(waitForPreview(url, running)).rejects.toBe(error);
  expect(request).toHaveBeenCalledTimes(2);
});
