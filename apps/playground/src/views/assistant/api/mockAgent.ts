import { type AGUIEvent, EventType } from '@ag-ui/core';
import { EventEncoder } from '@ag-ui/encoder';

import { type DraftFormInput, DraftFormSchema } from '../model/form';
import { posts, RunSchema } from './types';

const encoder = new EventEncoder();
const text = new TextEncoder();

/** 원문 확인과 공지 작성 두 단계만 제공한다. */
export const steps = ['게시글 확인', '초안 작성'] as const;

class DraftBusy extends Error {}

async function generate(post: number, signal: AbortSignal) {
  const response = await fetch('/assistant/draft', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(post),
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal,
  });
  if (response.status === 429) throw new DraftBusy();
  if (!response.ok) throw new Error('로컬 모델을 확인해 주세요.');
  return DraftFormSchema.parse(await response.json());
}

function* events(
  request: ReturnType<typeof RunSchema.parse>
): Generator<AGUIEvent, void, DraftFormInput | undefined> {
  const { threadId, runId } = request;
  yield { type: EventType.RUN_STARTED, threadId, runId };

  if ('resume' in request) {
    const [{ interruptId, payload }] = request.resume;
    if (
      request.state.threadId !== threadId ||
      request.state.interruptId !== interruptId ||
      interruptId === runId
    ) {
      yield {
        type: EventType.RUN_ERROR,
        message: '승인 요청이 일치하지 않습니다.',
      };
      return;
    }
    yield {
      type: EventType.RUN_FINISHED,
      threadId,
      runId,
      outcome: { type: 'success' },
      result: { interruptId, approved: payload.approved },
    };
    return;
  }

  const post = posts[request.forwardedProps.post];
  let draft = { title: `${post.subject} 안내`, body: post.notice };
  for (const stepName of steps) {
    const generated = yield { type: EventType.STEP_STARTED, stepName };
    if (generated) draft = generated;
    if (request.forwardedProps.fail && stepName === steps[1]) {
      yield { type: EventType.RUN_ERROR, message: '모의 실행 오류' };
      return;
    }
    yield { type: EventType.STEP_FINISHED, stepName };
  }
  yield {
    type: EventType.STATE_SNAPSHOT,
    snapshot: { threadId, interruptId: runId, draft },
  };
  yield { type: EventType.MESSAGES_SNAPSHOT, messages: [] };
  yield {
    type: EventType.RUN_FINISHED,
    threadId,
    runId,
    outcome: {
      type: 'interrupt',
      interrupts: [{ id: runId, reason: 'confirmation' }],
    },
  };
}

/** 승인과 거절은 탭에서만 처리하고, 로컬 생성에는 원문 번호만 보낸다. */
export async function mockRequest(
  _url: string,
  { body, signal }: RequestInit,
  local = false
) {
  if (typeof body !== 'string') throw new Error('요청 본문이 필요합니다.');
  const request = RunSchema.parse(JSON.parse(body));
  const stream = events(request);
  const pending = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  let stop: () => void;
  const response = new ReadableStream<Uint8Array>({
    start(controller) {
      stop = () => {
        if (pending.signal.aborted) return;
        pending.abort();
        clearTimeout(timer);
        signal?.removeEventListener('abort', stop);
        controller.close();
      };
      function emit(event: AGUIEvent) {
        controller.enqueue(text.encode(encoder.encode(event)));
      }
      function send(draft?: DraftFormInput) {
        if (pending.signal.aborted) return;
        let next = stream.next(draft);
        while (!next.done) {
          const event = next.value;
          emit(event);
          if (event.type === EventType.STEP_STARTED) {
            if (
              local &&
              event.stepName === steps[1] &&
              !('resume' in request) &&
              !request.forwardedProps.fail
            ) {
              void generate(request.forwardedProps.post, pending.signal).then(
                send,
                (error: unknown) => {
                  if (pending.signal.aborted) return;
                  emit({
                    type: EventType.RUN_ERROR,
                    code: error instanceof DraftBusy ? 'BUSY' : 'UNAVAILABLE',
                    message: '로컬 모델의 초안을 확인하지 못했습니다.',
                  });
                  stop();
                }
              );
            } else {
              timer = setTimeout(send, 600);
            }
            return;
          }
          next = stream.next();
        }
        stop();
      }
      if (signal?.aborted) return stop();
      signal?.addEventListener('abort', stop, { once: true });
      send();
    },
    cancel() {
      pending.abort();
      clearTimeout(timer);
      signal?.removeEventListener('abort', stop);
    },
  });
  return new Response(response, {
    headers: { 'Content-Type': encoder.getContentType() },
  });
}
