import { gzipSync } from 'node:zlib';

const timeout = 30_000;

function isRouterPrefetch(headers) {
  return (
    'next-router-prefetch' in headers ||
    'next-router-segment-prefetch' in headers
  );
}

function isPrefetch(headers) {
  return (
    isRouterPrefetch(headers) ||
    ['purpose', 'sec-purpose', 'x-purpose', 'x-moz'].some(name =>
      /\bprefetch\b/i.test(headers[name])
    )
  );
}

// 라우터가 뒤이어 요청하는 다른 화면의 JS·CSS에는 미리 가져오기 헤더가 없다.
async function holdRouterPrefetch(page, origin) {
  const pattern = origin + '/**';
  const ready = Promise.withResolvers();
  const hold = async route => {
    const request = route.request();
    if (
      request.resourceType() === 'fetch' &&
      isRouterPrefetch(request.headers())
    )
      await ready.promise;
    return route.fallback();
  };
  await page.route(pattern, hold);
  return async () => {
    ready.resolve();
    await page.unroute(pattern, hold);
  };
}

function checkResponse(response, path) {
  if (!response) throw new Error(`응답이 없습니다. ${path}`);
  if (!response.ok()) throw new Error(`HTTP ${response.status()} ${path}`);
}

async function readBundle(request, origin) {
  const kind = { script: 'js', stylesheet: 'css' }[request.resourceType()];
  if (!kind) return;
  const url = new URL(request.url());
  if (url.origin !== origin || !/^https?:$/.test(url.protocol)) return;
  if (isPrefetch(await request.allHeaders())) return;

  const response = await request.response();
  // 리디렉션 뒤의 실제 파일은 별도 요청으로 수집한다.
  if ([301, 302, 303, 307, 308].includes(response?.status())) return;
  checkResponse(response, url.pathname);
  const body = await response.body();
  if (!body.length) throw new Error(`빈 번들입니다. ${url.pathname}`);
  url.hash = '';
  return { kind, url: url.href, body };
}

function totals(bundles) {
  const result = {
    js: { bytes: 0, gzip: 0, count: 0 },
    css: { bytes: 0, gzip: 0, count: 0 },
  };
  const seen = new Set();
  for (const bundle of bundles) {
    if (!bundle || seen.has(bundle.url)) continue;
    seen.add(bundle.url);
    const sum = result[bundle.kind];
    sum.bytes += bundle.body.length;
    sum.gzip += gzipSync(bundle.body).length;
    sum.count++;
  }
  for (const [kind, sum] of Object.entries(result)) {
    if (!sum.count) throw new Error(`초기 ${kind} 번들이 없습니다.`);
  }
  return result;
}

/** 첫 화면의 입력란이 보일 때까지 요청한 파일의 원본과 gzip 크기를 합산한다. */
export async function measureInitial(page, url, input = '#post-keyword') {
  const target = new URL(url);
  const resume = await holdRouterPrefetch(page, target.origin);
  const pending = [];
  const { promise: failure, reject } = Promise.withResolvers();
  const wait = task => Promise.race([failure, task]);
  const collect = request => {
    const bundle = readBundle(request, target.origin);
    // 스크립트 오류로 입력란이 렌더링되지 않아도 원래 요청 오류를 보고한다.
    bundle.catch(reject);
    pending.push(bundle);
  };

  const timer = setTimeout(
    () => reject(new Error('초기 화면과 번들 응답 대기 시간을 초과했습니다.')),
    timeout
  );
  try {
    page.on('request', collect);
    try {
      const document = await wait(
        page.goto(target.href, { waitUntil: 'load', timeout })
      );
      checkResponse(document, target.pathname);
      await wait(page.locator(input).waitFor({ state: 'visible', timeout }));
    } finally {
      page.off('request', collect);
    }
    return totals(await wait(Promise.all(pending)));
  } finally {
    clearTimeout(timer);
    await resume();
  }
}
