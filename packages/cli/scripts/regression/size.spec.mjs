import { EventEmitter } from 'node:events';
import { gzipSync } from 'node:zlib';

import { measureInitial } from './size.mjs';

const { jest } = import.meta;
const url = 'http://localhost:4321/a2ui';
const js = Buffer.from('const title = "게시글 검색";');
const css = Buffer.from('body { margin: 0 }');

function response(status, body) {
  if (!status) return null;
  return {
    status: () => status,
    ok: () => status >= 200 && status < 300,
    body: async () => body,
  };
}

function request(type, path, body, { headers = {}, status = 200 } = {}) {
  return {
    resourceType: () => type,
    url: () => new URL(path, url).href,
    allHeaders: async () => headers,
    response: async () => response(status, body),
  };
}

const script = request('script', '/entry.js', js);
const style = request('stylesheet', '/app.css', css);

function createPage(requests, onReady) {
  const page = new EventEmitter();
  page.route = jest.fn();
  page.unroute = jest.fn();
  page.goto = jest.fn(async () => {
    for (const item of requests) page.emit('request', item);
    return response(200);
  });
  const waitFor = jest.fn(async () => onReady?.(page));
  page.locator = jest.fn(() => ({ waitFor }));
  return page;
}

test('검색창이 보이기까지 요청한 파일을 URL별로 한 번씩 압축하고 바이트를 더한다', async () => {
  const chunk = Buffer.from('console.log("검색");');
  const page = createPage(
    [
      script,
      script,
      request('script', '/entry.js#fragment', js),
      request('stylesheet', '/theme', css),
      request('stylesheet', '/theme', css),
    ],
    current =>
      current.emit('request', request('script', '/entry.js?v=2', chunk))
  );
  const otherListener = jest.fn();
  page.on('request', otherListener);

  await expect(measureInitial(page, url)).resolves.toEqual({
    js: {
      bytes: js.length + chunk.length,
      gzip: gzipSync(js).length + gzipSync(chunk).length,
      count: 2,
    },
    css: { bytes: css.length, gzip: gzipSync(css).length, count: 1 },
  });
  expect(page.goto).toHaveBeenCalledWith(
    url,
    expect.objectContaining({ waitUntil: 'load' })
  );
  expect(page.locator).toHaveBeenCalledWith('#post-keyword');
  expect(page.locator.mock.results[0].value.waitFor).toHaveBeenCalledWith(
    expect.objectContaining({ state: 'visible' })
  );
  expect(page.listeners('request')).toEqual([otherListener]);
});

test('Starter는 서비스 이름 입력이 표시될 때까지 첫 화면의 번들을 수집한다', async () => {
  const page = createPage([script, style]);
  const home = 'http://localhost:4321/';
  const result = await measureInitial(page, home, '#project-name');
  expect(page.locator).toHaveBeenCalledWith('#project-name');
  expect(result.js.count).toBe(1);
  expect(result.css.count).toBe(1);
});

function route(headers, type = 'fetch') {
  return {
    request: () => ({ resourceType: () => type, headers: () => headers }),
    fallback: jest.fn(),
  };
}

test.each(['next-router-prefetch', 'next-router-segment-prefetch'])(
  '%s 요청은 초기 수집을 끝낸 뒤 기존 요청 검사로 넘긴다',
  async header => {
    const prefetch = route({ [header]: '1' });
    const normal = route({ rsc: '1' });
    const asset = route({ [header]: '1' }, 'script');
    let resumed;
    const page = createPage([script, style], async current => {
      const [pattern, handle] = current.route.mock.calls[0];
      expect(pattern).toBe('http://localhost:4321/**');
      prefetch.fallback.mockImplementation(() =>
        current.emit('request', request('script', '/other-page.js', js))
      );
      resumed = handle(prefetch);
      await handle(normal);
      await handle(asset);
      expect(normal.fallback).toHaveBeenCalledTimes(1);
      expect(asset.fallback).toHaveBeenCalledTimes(1);
      expect(prefetch.fallback).not.toHaveBeenCalled();
    });
    const result = await measureInitial(page, url);
    await resumed;
    expect(prefetch.fallback).toHaveBeenCalledTimes(1);
    expect(result.js.count).toBe(1);
    expect(page.unroute).toHaveBeenCalledWith(...page.route.mock.calls[0]);
  }
);

test('입력란 검사에 실패해도 라우터의 미리 가져오기를 재개한다', async () => {
  const prefetch = route({ 'next-router-prefetch': '1' });
  let resumed;
  const page = createPage([script, style], current => {
    const [, handle] = current.route.mock.calls[0];
    resumed = handle(prefetch);
    throw new Error('입력란 오류');
  });
  await expect(measureInitial(page, url)).rejects.toThrow('입력란 오류');
  await resumed;
  expect(prefetch.fallback).toHaveBeenCalledTimes(1);
  expect(page.unroute).toHaveBeenCalledWith(...page.route.mock.calls[0]);
});

test('외부 출처, 프리페치, 리디렉션과 번들이 아닌 요청을 제외한다', async () => {
  const page = createPage([
    script,
    style,
    request('script', 'http://localhost:4322/external.js', js),
    request('stylesheet', 'https://localhost:4321/external.css', css),
    request('script', 'blob:http://localhost:4321/inline', js),
    request('script', '/old.js', null, { status: 302 }),
    request('fetch', '/data.js', js),
    request('image', '/logo.css', css),
    ...[
      { purpose: 'prefetch' },
      { 'sec-purpose': 'Prefetch;prerender' },
      { 'next-router-prefetch': '1' },
      { 'next-router-segment-prefetch': '/_tree' },
    ].map(headers =>
      request('script', '/future.js', null, { headers, status: 404 })
    ),
  ]);
  const result = await measureInitial(page, url);
  expect(result.js.count).toBe(1);
  expect(result.css.count).toBe(1);
});

test.each([
  [[script], '초기 css 번들'],
  [[style], '초기 js 번들'],
  [
    [script, style, request('script', '/more', null, { status: null })],
    '응답이 없습니다. /more',
  ],
  [
    [script, style, request('stylesheet', '/broken', null, { status: 500 })],
    'HTTP 500 /broken',
  ],
  [
    [script, style, request('stylesheet', '/empty', Buffer.alloc(0))],
    '빈 번들',
  ],
])(
  '번들 측정에 실패하면 요청 리스너를 제거한다 %#',
  async (requests, error) => {
    const page = createPage(requests);
    await expect(measureInitial(page, url)).rejects.toThrow(error);
    expect(page.listenerCount('request')).toBe(0);
  }
);

test.each([null, 404])(
  '문서 응답 오류(%s)에서는 검색창을 기다리지 않는다',
  async status => {
    const page = createPage([]);
    page.goto.mockResolvedValue(response(status));
    await expect(measureInitial(page, url)).rejects.toThrow('/a2ui');
    expect(page.locator).not.toHaveBeenCalled();
    expect(page.listenerCount('request')).toBe(0);
  }
);

test('검색창이 뜨지 않아도 번들 오류를 바로 보고한다', async () => {
  const page = createPage([style], current => {
    current.emit('request', request('script', '/route', null, { status: 404 }));
    return new Promise(() => {});
  });
  await expect(measureInitial(page, url)).rejects.toThrow('HTTP 404 /route');
  expect(page.listenerCount('request')).toBe(0);
});

test('응답 본문이 오지 않으면 제한 시간 안에 측정을 끝낸다', async () => {
  jest.useFakeTimers();
  try {
    const page = createPage([
      style,
      request('script', '/slow', new Promise(() => {})),
    ]);
    const result = expect(measureInitial(page, url)).rejects.toThrow(
      '대기 시간을 초과'
    );
    await jest.runOnlyPendingTimersAsync();
    await result;
    expect(page.listenerCount('request')).toBe(0);
    expect(jest.getTimerCount()).toBe(0);
  } finally {
    jest.useRealTimers();
  }
});
