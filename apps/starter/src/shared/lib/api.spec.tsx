import { server } from '@shared/api/mocks/testServer';
import { http, HttpResponse } from 'msw/http';
import { z } from 'zod';

import { ApiError, fetchApi } from './api';

const ItemSchema = z.object({ data: z.object({ id: z.number() }) });
const itemUrl = 'http://localhost:9090/api/items/1';

describe('서버 전용 API 요청', () => {
  test('응답을 검사하고 스키마가 선언한 필드만 반환한다', async () => {
    server.use(
      http.get(itemUrl, () =>
        HttpResponse.json({ data: { id: 1 }, extra: true })
      )
    );
    await expect(
      fetchApi('/api/items/1', { schema: ItemSchema })
    ).resolves.toEqual({ data: { id: 1 } });
  });

  test('응답 스키마가 다르면 거부한다', async () => {
    server.use(
      http.get(itemUrl, () => HttpResponse.json({ data: { id: '1' } }))
    );
    await expect(
      fetchApi('/api/items/1', { schema: ItemSchema })
    ).rejects.toBeInstanceOf(z.ZodError);
  });

  test('스키마 없이 호출하면 검증하지 않은 본문을 반환한다', async () => {
    server.use(http.get(itemUrl, () => HttpResponse.json({ data: { id: 1 } })));
    await expect(fetchApi('/api/items/1')).resolves.toEqual({
      data: { id: 1 },
    });
  });

  test('본문이 없는 성공 응답을 처리한다', async () => {
    server.use(
      http.get(itemUrl, () => new HttpResponse(null, { status: 204 }))
    );
    await expect(fetchApi('/api/items/1')).resolves.toBeUndefined();
  });

  test('비정상 상태가 포함된 오류를 전달한다', async () => {
    server.use(
      http.get(itemUrl, () => new HttpResponse(null, { status: 503 }))
    );
    await expect(fetchApi('/api/items/1')).rejects.toBeInstanceOf(ApiError);
    await expect(fetchApi('/api/items/1')).rejects.toMatchObject({
      status: 503,
    });
  });

  test.each([
    'https://example.test/items',
    '//example.test/items',
    '/\\example.test/items',
  ])('외부 경로 %s를 거절한다', async path => {
    await expect(fetchApi(path)).rejects.toThrow(
      'API 요청 경로가 올바르지 않습니다.'
    );
  });

  test('API 주소가 설정되지 않았으면 호출하는 순간 알린다', async () => {
    const previous = process.env.APP_API_URL;
    delete process.env.APP_API_URL;
    try {
      await expect(fetchApi('/api/items/1')).rejects.toThrow(
        'APP_API_URL 설정이 필요합니다.'
      );
    } finally {
      process.env.APP_API_URL = previous;
    }
  });
});
