import { server } from '@shared/api/mocks/testServer';
import { http, HttpResponse } from 'msw/http';
import { z } from 'zod';

import { fetchApi } from './api';
import { getHandlerURI } from './url';

const ItemResSchema = z.object({
  data: z.object({ id: z.number() }),
});

describe('fetchApi 응답 검증', () => {
  const respond = (body: Record<string, unknown>) =>
    server.use(
      http.get(getHandlerURI('/api/items/1'), () => HttpResponse.json(body))
    );

  test('스키마가 선언한 필드만 반환한다', async () => {
    respond({ data: { id: 1, secret: 'hidden' }, extra: true });

    await expect(
      fetchApi('/api/items/1', { auth: 'none', schema: ItemResSchema })
    ).resolves.toEqual({ data: { id: 1 } });
  });

  test('응답이 스키마와 다르면 받은 값을 전달하지 않고 거절한다', async () => {
    respond({ data: { id: '1' } });

    await expect(
      fetchApi('/api/items/1', { auth: 'none', schema: ItemResSchema })
    ).rejects.toBeInstanceOf(z.ZodError);
  });

  test('스키마가 없으면 응답 본문을 그대로 반환한다', async () => {
    respond({ data: { id: 1, secret: 'hidden' } });

    await expect(fetchApi('/api/items/1', { auth: 'none' })).resolves.toEqual({
      data: { id: 1, secret: 'hidden' },
    });
  });

  test('본문이 없어도 필수 응답 필드는 검증한다', async () => {
    server.use(
      http.get(
        getHandlerURI('/api/items/1'),
        () => new HttpResponse(null, { status: 204 })
      )
    );

    await expect(
      fetchApi('/api/items/1', { auth: 'none', schema: ItemResSchema })
    ).rejects.toBeInstanceOf(z.ZodError);
  });
});

describe('fetchApi 요청 취소', () => {
  const abortBeforeResponse = (controller: AbortController, reason: Error) =>
    server.use(
      http.all(getHandlerURI('/api/items/1'), () => {
        controller.abort(reason);
        return HttpResponse.json({});
      })
    );

  test.each([
    ['없을', undefined],
    ['있을', new AbortController().signal],
  ] as const)(
    '호출자 신호가 %s 때도 15초 동안 응답이 없으면 조회를 중단한다',
    async (_, signal) => {
      const timeout = new AbortController();
      jest.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(timeout.signal);
      const reason = new DOMException('응답 시간 초과', 'TimeoutError');
      abortBeforeResponse(timeout, reason);

      await expect(
        fetchApi('/api/items/1', { auth: 'none', signal })
      ).rejects.toBe(reason);
      expect(AbortSignal.timeout).toHaveBeenCalledWith(15_000);
    }
  );

  test('변경 요청은 응답이 늦어도 중단하지 않고 결과를 전달한다', async () => {
    const timeout = new AbortController();
    jest.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal);
    server.use(
      http.post(getHandlerURI('/api/items'), () => {
        timeout.abort();
        return HttpResponse.json({ data: { id: 1 } });
      })
    );

    await expect(
      fetchApi('/api/items', { auth: 'none', method: 'POST' })
    ).resolves.toEqual({ data: { id: 1 } });
  });

  test.each(['GET', 'POST'])(
    '%s 요청을 호출자가 먼저 취소하면 취소 사유를 그대로 전달한다',
    async method => {
      const controller = new AbortController();
      const reason = new Error('요청 취소');
      abortBeforeResponse(controller, reason);

      await expect(
        fetchApi('/api/items/1', {
          auth: 'none',
          method,
          signal: controller.signal,
        })
      ).rejects.toBe(reason);
    }
  );
});
