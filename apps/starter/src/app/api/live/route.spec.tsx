import { server } from '@shared/api/mocks/testServer';
import { http, HttpResponse } from 'msw/http';

import { GET } from './route';

jest.mock('node:timers/promises', () => ({
  ...jest.requireActual('node:timers/promises'),
  setTimeout: jest.fn().mockResolvedValue(undefined),
}));

const url = 'http://localhost/api/live?enabled=true&page=2';
const api = 'http://localhost:9090/api/notices';
const item = { id: '1', title: '점검 안내', updatedAt: '2026-04-16T09:30:00Z' };
const list = { page: 1, total: 1, items: [item] };

beforeEach(() => {
  jest.replaceProperty(process, 'env', { ...process.env });
  delete process.env.LIVE_NOTIFICATIONS;
});

async function read(reader: ReadableStreamDefaultReader<Uint8Array>) {
  const frame = new TextDecoder().decode((await reader.read()).value);
  expect(frame).toMatch(/^id: \d+\ndata: .+\n\n$/);
  return JSON.parse(frame.split('\n')[1].slice(6));
}

test('예시 공지는 별도 API 없이 도착하며 다시 연결하면 최신 목록을 전송한다', async () => {
  delete process.env.APP_API_URL;
  const fetch = jest.spyOn(globalThis, 'fetch');
  const response = GET(new Request(url));
  expect(response.headers.get('content-type')).toContain('text/event-stream');
  expect(response.headers.get('cache-control')).toContain('no-store');
  const reader = response.body!.getReader();
  expect((await read(reader)).items).toHaveLength(1);
  const latest = await read(reader);
  expect(latest.items).toHaveLength(2);
  expect(new TextDecoder().decode((await reader.read()).value)).toBe(
    ': keep-alive\n\n'
  );
  await reader.cancel();
  const resumed = GET(
    new Request(url, { headers: { 'Last-Event-ID': '2' } })
  ).body!.getReader();
  expect(await read(resumed)).toEqual(latest);
  await resumed.cancel();
  const manual = GET(new Request(url + '&after=2')).body!.getReader();
  expect(await read(manual)).toEqual(latest);
  await manual.cancel();
  const bad = GET(new Request(url + '&after=bad')).body!.getReader();
  expect((await read(bad)).items).toHaveLength(1);
  await bad.cancel();
  expect(fetch).not.toHaveBeenCalled();
});

test.each([
  ['false', 404],
  ['yes', 503],
  ['', 503],
])('서버 플래그 %p는 URL로 우회할 수 없다', (flag, status) => {
  const fetch = jest.spyOn(globalThis, 'fetch');
  process.env.LIVE_NOTIFICATIONS = String(flag);
  const response = GET(new Request(url));
  expect(response.status).toBe(status);
  expect(response.body).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});

test.each(['', 'broken', 'file:///example', 'https://example.com?path=admin'])(
  '잘못된 서버 주소는 요청이나 예시 전환 없이 차단한다 %#',
  base => {
    process.env.APP_API_URL = base;
    const fetch = jest.spyOn(globalThis, 'fetch');
    expect(GET(new Request(url)).status).toBe(503);
    expect(fetch).not.toHaveBeenCalled();
  }
);

test('공개 목록만 조회하며 API 오류, 비공개 필드, 잘못된 페이지를 노출하지 않고 복구한다', async () => {
  process.env.LIVE_NOTIFICATIONS = 'true';
  const fetch = jest.spyOn(globalThis, 'fetch');
  const results = [
    new HttpResponse(null, { status: 403 }),
    HttpResponse.json({ ...list, items: [{ ...item, published: false }] }),
    HttpResponse.json({ ...list, page: 2, total: 9 }),
    HttpResponse.json(list),
    HttpResponse.json({ page: 1, total: 0, items: [] }),
  ];
  server.use(http.get(api, () => results.shift() ?? HttpResponse.error()));
  const reader = GET(new Request(url)).body!.getReader();
  for (let index = 0; index < 3; index++) expect(await read(reader)).toBeNull();
  expect(await read(reader)).toEqual(list);
  expect((await read(reader)).items).toEqual([]);
  await reader.cancel();
  expect(fetch).toHaveBeenCalledWith(
    api + '?page=1',
    expect.objectContaining({ cache: 'no-store', redirect: 'error' })
  );
});

test('15초 제한을 넘긴 조회는 다음 주기에 다시 시도한다', async () => {
  const timeout = new AbortController();
  jest.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(timeout.signal);
  server.use(
    http.get(api, () => {
      timeout.abort();
      return HttpResponse.json(list);
    })
  );
  const reader = GET(new Request(url)).body!.getReader();
  expect(await read(reader)).toBeNull();
  expect(AbortSignal.timeout).toHaveBeenCalledWith(15_000);
  expect(await read(reader)).toEqual(list);
  await reader.cancel();
});

test('브라우저가 떠나면 조회 중인 요청까지 취소한다', async () => {
  const client = new AbortController();
  const fetch = jest.spyOn(globalThis, 'fetch');
  server.use(
    http.get(api, () => {
      client.abort();
      return HttpResponse.json(list);
    })
  );
  const reader = GET(
    new Request(url, { signal: client.signal })
  ).body!.getReader();
  expect((await reader.read()).done).toBe(true);
  expect(fetch.mock.calls[0][1]?.signal?.aborted).toBe(true);
});
