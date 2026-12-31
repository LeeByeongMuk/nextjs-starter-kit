import 'server-only';

import { z } from 'zod';

import { DraftFormSchema } from '../model/form';
import { posts } from './types';

const settings = z.object({
  KIT_DRAFT_MODEL: z.enum(['gemma3:4b', 'qwen2.5:7b']),
  KIT_DRAFT_PORT: z
    .string()
    .regex(/^[1-9]\d{0,4}$/)
    .refine(port => Number(port) <= 65535),
  KIT_OLLAMA_PORT: z
    .string()
    .regex(/^[1-9]\d{3,4}$/)
    .refine(port => Number(port) >= 1024 && Number(port) <= 65535),
});

const draftFormat = {
  type: 'object',
  properties: { title: { type: 'string' }, body: { type: 'string' } },
  required: ['title', 'body'],
  additionalProperties: false,
};

const listing = z.object({
  models: z.array(z.looseObject({ name: z.string(), model: z.string() })),
});

const installed = z.object({
  size: z.int().positive(),
  details: z.object({ format: z.literal('gguf') }),
  remote_host: z.literal('').optional(),
  remote_model: z.literal('').optional(),
});

const completion = z.object({
  model: z.string(),
  done: z.literal(true),
  done_reason: z.literal('stop'),
  message: z.object({
    role: z.literal('assistant'),
    content: z.string(),
    tool_calls: z.tuple([]).optional(),
  }),
});

const headers = { 'Cache-Control': 'no-store' };
let busy = false;

function unavailable(status: number) {
  return new Response(null, { status, headers });
}

async function readText(input: Request | Response, limit: number) {
  const reader = input.body?.getReader();
  if (!reader) throw new Error('본문이 필요합니다.');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let text = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return text + decoder.decode();
      limit -= value.byteLength;
      if (limit < 0) throw new Error('본문이 너무 큽니다.');
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

async function generate(
  config: z.infer<typeof settings>,
  post: (typeof posts)[number],
  signal: AbortSignal
) {
  const model = config.KIT_DRAFT_MODEL;
  const api = `http://127.0.0.1:${config.KIT_OLLAMA_PORT}/api`;
  const options = { cache: 'no-store', redirect: 'error', signal } as const;
  const tags = await fetch(api + '/tags', options);
  if (!tags.ok) return unavailable(503);
  const { models } = listing.parse(
    JSON.parse(await readText(tags, 1024 * 1024))
  );
  const matches = models.filter(
    entry => entry.model === model || entry.name === model
  );
  if (
    matches.length !== 1 ||
    matches[0].name !== model ||
    matches[0].model !== model ||
    !installed.safeParse(matches[0]).success
  )
    return unavailable(503);

  signal.throwIfAborted();
  const result = await fetch(api + '/chat', {
    ...options,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      stream: false,
      options: { temperature: 0, num_predict: 512 },
      format: draftFormat,
      messages: [
        {
          role: 'system',
          content:
            '제공한 JSON에서 게시판 안내 공지를 작성하세요. 제목은 간결한 한국어 한 줄로 쓰세요. 본문에는 원문에 나온 조건과 사용 방법을 모두 담으세요. 기능 이름, 버튼 이름, 분류와 효과의 구체적인 이름은 한 글자도 바꾸지 마세요. 기능을 추가하거나 추정하지 마세요. 존댓말을 사용하고 링크와 마크업은 제외하세요. JSON 필드는 title과 body 두 가지입니다.',
        },
        {
          role: 'user',
          content: JSON.stringify({
            originalHeadline: post.title,
            sourceText: post.body,
          }),
        },
      ],
    }),
  });
  if (!result.ok) return unavailable(503);
  const response = completion.parse(
    JSON.parse(await readText(result, 96 * 1024))
  );
  if (response.model !== model) return unavailable(503);
  const draft = DraftFormSchema.parse(JSON.parse(response.message.content));
  signal.throwIfAborted();
  return Response.json(draft, { headers });
}

// 빌드가 NODE_ENV를 상수로 바꾸므로 프로덕션 번들은 실행 환경과 관계없이 꺼진다.
function readSettings() {
  if (process.env.NODE_ENV !== 'development') return;
  return settings.safeParse(process.env).data;
}

/** 개발 서버가 명시적으로 선택한 모델만 화면에 표시한다. */
export function draftModel() {
  return readSettings()?.KIT_DRAFT_MODEL;
}

/** 원문 번호만 받아 서버에 내장한 예시 한 건으로 초안을 요청한다. */
export async function requestLocalDraft(request: Request) {
  const config = readSettings();
  if (!config) return unavailable(404);
  const expected = new URL(`http://127.0.0.1:${config.KIT_DRAFT_PORT}`);
  const site = request.headers.get('sec-fetch-site');
  if (
    request.headers.get('origin') !== expected.origin ||
    request.headers.get('host') !== expected.host ||
    (site !== null && site !== 'same-origin')
  )
    return unavailable(403);
  if (request.headers.get('content-type') !== 'application/json')
    return unavailable(400);
  const id = await readText(request, 3).catch(() => '');
  if (!/^(0|[1-9]\d{0,2})$/.test(id) || !posts[Number(id)])
    return unavailable(400);
  if (busy) return unavailable(429);
  busy = true;
  try {
    const signal = AbortSignal.any([
      request.signal,
      AbortSignal.timeout(60_000),
    ]);
    return await generate(config, posts[Number(id)], signal);
  } catch {
    return unavailable(503);
  } finally {
    busy = false;
  }
}
