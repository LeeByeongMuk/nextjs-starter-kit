import { server } from '@shared/api/mocks/testServer';
import { http, HttpResponse } from 'msw/http';

import { POST } from './route';

const model = 'gemma3:4b';
const origin = 'http://127.0.0.1:3100';
const api = 'http://127.0.0.1:11434/api';
const generated = {
  title: '게시판 안내',
  body: '로그인하면 글을 쓸 수 있습니다.',
};
const installed = {
  model,
  name: model,
  size: 100,
  details: { format: 'gguf' },
};
const answer = {
  model,
  done: true,
  done_reason: 'stop',
  message: { role: 'assistant', content: JSON.stringify(generated) },
};

function post(body = '0', headers = {}, signal?: AbortSignal) {
  return POST(
    new Request(origin + '/assistant/draft', {
      method: 'POST',
      headers: {
        origin,
        host: '127.0.0.1:3100',
        'content-type': 'application/json',
        ...headers,
      },
      body,
      signal,
    })
  );
}

beforeEach(() => {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    NODE_ENV: 'development',
    KIT_DRAFT_MODEL: model,
    KIT_DRAFT_PORT: '3100',
    KIT_OLLAMA_PORT: '11434',
  });
  server.use(
    http.get(api + '/tags', () => HttpResponse.json({ models: [installed] }))
  );
});

it.each([
  { NODE_ENV: 'production' },
  { KIT_DRAFT_MODEL: undefined },
  { KIT_DRAFT_MODEL: '' },
  { KIT_DRAFT_MODEL: 'unlisted:cloud' },
  { KIT_DRAFT_MODEL: 'gemma3:4b-cloud' },
  { KIT_OLLAMA_PORT: '11434@host' },
  { KIT_OLLAMA_PORT: '65536' },
  { KIT_DRAFT_PORT: '3100/extra' },
  { KIT_DRAFT_PORT: '3100.0' },
])('개발용 로컬 실행 조건을 벗어나면 요청을 보내지 않는다 %#', async patch => {
  Object.assign(process.env, patch);
  const fetch = jest.spyOn(globalThis, 'fetch');
  expect((await post()).status).toBe(404);
  expect(fetch).not.toHaveBeenCalled();
});

it.each([
  { origin: 'https://example.org' },
  { origin: 'null' },
  { origin: 'http://127.0.0.1:3101' },
  { origin: 'http://localhost:3100' },
  { host: 'example.org:3100' },
  { host: 'localhost:3100' },
  { 'sec-fetch-site': 'cross-site' },
  { 'sec-fetch-site': 'same-site' },
])('지정한 루프백 화면 밖의 요청을 막는다 %#', async headers => {
  const fetch = jest.spyOn(globalThis, 'fetch');
  expect((await post('0', headers)).status).toBe(403);
  expect(fetch).not.toHaveBeenCalled();
});

it.each([
  '',
  'null',
  '"0"',
  '-1',
  '3',
  '0.0',
  '[]',
  '{"post":1,"draft":"private"}',
  '0'.repeat(5000),
])('내장 원문 번호 외에는 추론을 요청하지 않는다 %#', async body => {
  const fetch = jest.spyOn(globalThis, 'fetch');
  expect((await post(body)).status).toBe(400);
  expect(fetch).not.toHaveBeenCalled();
});

it('브라우저가 보낸 헤더와 예상 초안은 모델에 넘기지 않는다', async () => {
  let captured: Request | undefined;
  let sent = '';
  server.use(
    http.post(api + '/chat', async ({ request }) => {
      captured = request;
      sent = await request.text();
      return HttpResponse.json(answer);
    })
  );
  const result = await post('0', { 'x-example': 'private' });
  expect(result.status).toBe(200);
  expect(result.headers.get('cache-control')).toContain('no-store');
  expect(await result.json()).toEqual(generated);
  expect(captured?.headers.has('x-example')).toBe(false);
  expect(JSON.parse(sent)).toMatchObject({
    model,
    stream: false,
    format: { required: ['title', 'body'], additionalProperties: false },
  });
  expect(sent).toContain('계정과 로그인 흐름 확인하기');
  expect(sent).toContain('글쓰기 버튼이 나타납니다.');
  expect(sent).not.toContain('게시글을 작성하려면 먼저');
  expect(sent).not.toContain('검색과 분류 살펴보기');
  expect(sent).not.toContain('private');
  expect(JSON.parse(sent)).not.toHaveProperty('tools');
});

it.each([
  [],
  [installed, installed],
  [{ ...installed, remote_host: 'example.org' }],
  [{ ...installed, remote_model: 'remote' }],
  [{ ...installed, size: 0 }],
  [{ ...installed, model: 'different' }],
  [{ ...installed, details: {} }],
])('로컬 모델 하나를 확인할 수 없으면 멈춘다 %#', async (...models) => {
  const called = jest.fn();
  server.use(
    http.get(api + '/tags', () => HttpResponse.json({ models })),
    http.post(api + '/chat', () => {
      called();
      return HttpResponse.json(answer);
    })
  );
  expect((await post()).status).toBe(503);
  expect(called).not.toHaveBeenCalled();
});

it.each([
  { done: false },
  { done_reason: 'length' },
  { model: 'other' },
  {
    message: {
      ...answer.message,
      tool_calls: [{ function: { name: 'publish' } }],
    },
  },
  { message: { ...answer.message, content: 'invalid' } },
  ...[
    { action: 'publish' },
    { body: '<a>private</a>' },
    { title: '괜찮은 줄\n다음 줄' },
    { body: 'private'.repeat(15000) },
  ].map(patch => ({
    message: {
      ...answer.message,
      content: JSON.stringify({ ...generated, ...patch }),
    },
  })),
])(
  '완료되지 않았거나 허용한 두 필드를 벗어난 응답을 거절한다 %#',
  async patch => {
    server.use(
      http.post(api + '/chat', () => HttpResponse.json({ ...answer, ...patch }))
    );
    const result = await post();
    expect(result.status).toBe(503);
    expect(await result.text()).toBe('');
  }
);

it('동시에 들어온 요청을 보류하고 중단 후 새 요청을 받는다', async () => {
  const pending = new AbortController();
  const started = Promise.withResolvers<void>();
  let providerSignal: AbortSignal | undefined;
  server.use(
    http.post(
      api + '/chat',
      async ({ request }) => {
        providerSignal = request.signal;
        started.resolve();
        await new Promise<void>(resolve =>
          request.signal.addEventListener('abort', () => resolve(), {
            once: true,
          })
        );
        return HttpResponse.json(answer);
      },
      { once: true }
    )
  );
  const inFlight = post('0', {}, pending.signal);
  await started.promise;
  try {
    expect((await post('1')).status).toBe(429);
  } finally {
    pending.abort();
  }
  expect((await inFlight).status).toBe(503);
  expect(providerSignal?.aborted).toBe(true);
  server.use(http.post(api + '/chat', () => HttpResponse.json(answer)));
  expect((await post('2')).status).toBe(200);
});

it('모델의 응답을 다른 주소로 따라가지 않는다', async () => {
  const followed = jest.fn();
  server.use(
    http.post(api + '/chat', () =>
      HttpResponse.redirect('https://example.org', 307)
    ),
    http.all('https://example.org/*', () => {
      followed();
      return HttpResponse.json(answer);
    })
  );
  expect((await post()).status).toBe(503);
  expect(followed).not.toHaveBeenCalled();
});
