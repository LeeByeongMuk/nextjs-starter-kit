import 'server-only';

import { setTimeout as delay } from 'node:timers/promises';

import { noticeListPath } from '@frontend-kit/core/notices';
import { fetchApi } from '@shared/lib/api';

import { noticeSource } from '../config/live';
import { LiveListResSchema } from './types';

const samples = [
  {
    id: 'maintenance',
    title: '정기 점검 시간 변경 안내',
    updatedAt: '2026-04-17T01:30:00Z',
  },
  {
    id: 'search',
    title: '공지사항에서 제목 검색을 지원합니다',
    updatedAt: '2026-04-17T00:00:00Z',
  },
];

function sampleList(total: number) {
  return LiveListResSchema.parse({
    page: 1,
    total,
    items: samples.slice(-total),
  });
}

/** 한 번에 한 요청만 실행하고, 오류가 나면 다음 조회까지 이전 공지를 숨긴다. */
export function openNoticeStream(request: Request) {
  const source = noticeSource();
  const headers = new Headers({ 'Cache-Control': 'no-store, no-transform' });
  if (source === 'off' || source === 'invalid') {
    return new Response(null, {
      status: source === 'off' ? 404 : 503,
      headers,
    });
  }

  headers.set('Content-Type', 'text/event-stream; charset=utf-8');
  headers.set('X-Accel-Buffering', 'no');
  const encoder = new TextEncoder();
  const stop = new AbortController();
  const signal = AbortSignal.any([request.signal, stop.signal]);
  const cursor =
    request.headers.get('last-event-id') ??
    new URL(request.url).searchParams.get('after');
  let id = cursor && /^[1-9]\d{0,8}$/.test(cursor) ? Number(cursor) : 0;
  let previous = '';
  const stream = new ReadableStream({
    async pull(controller) {
      let data = 'null';
      try {
        if (previous) await delay(5000, undefined, { signal });
        signal.throwIfAborted();
        const list =
          source === 'api'
            ? await fetchApi(noticeListPath(1), {
                schema: LiveListResSchema,
                cache: 'no-store',
                signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
              })
            : sampleList(id ? 2 : 1);
        data = JSON.stringify(list);
      } catch {
        // HTTP 오류와 검증 실패는 원문 없이 같은 복구 신호로 전송한다.
      }
      if (stop.signal.aborted) return;
      if (signal.aborted) {
        controller.close();
        return;
      }
      const frame =
        data === previous && data !== 'null'
          ? ': keep-alive\n\n'
          : `id: ${++id}\ndata: ${data}\n\n`;
      previous = data;
      controller.enqueue(encoder.encode(frame));
    },
    cancel() {
      stop.abort();
    },
  });

  return new Response(stream, { headers });
}
