import { type AGUIEvent, EventType } from '@ag-ui/core';
import { EventEncoder } from '@ag-ui/encoder';

import { posts, RunSchema } from './types';

const encoder = new EventEncoder();
const text = new TextEncoder();

/** 이 모의 실행은 원문 확인과 공지 작성 두 단계만 제공한다. */
export const steps = ['게시글 확인', '초안 작성'] as const;

function* events(input: unknown): Generator<AGUIEvent> {
  const request = RunSchema.parse(input);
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

  for (const stepName of steps) {
    yield { type: EventType.STEP_STARTED, stepName };
    if (request.forwardedProps.fail && stepName === steps[1]) {
      yield { type: EventType.RUN_ERROR, message: '모의 실행 오류' };
      return;
    }
    yield { type: EventType.STEP_FINISHED, stepName };
  }
  const post = posts[request.forwardedProps.post];
  const draft = { title: `${post.subject} 안내`, body: post.notice };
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

/** HttpAgent가 직렬화한 요청을 받아 브라우저 안에서만 SSE 응답을 만든다. */
export async function mockRequest(_url: string, { body, signal }: RequestInit) {
  if (typeof body !== 'string') throw new Error('요청 본문이 필요합니다.');
  const stream = events(JSON.parse(body));
  let timer: ReturnType<typeof setTimeout>;
  let stop: () => void;
  const response = new ReadableStream<Uint8Array>({
    start(controller) {
      stop = () => {
        clearTimeout(timer);
        controller.close();
      };
      function send() {
        let next = stream.next();
        while (!next.done) {
          const event = next.value;
          controller.enqueue(text.encode(encoder.encode(event)));
          if (event.type === EventType.STEP_STARTED) {
            timer = setTimeout(send, 600);
            return;
          }
          next = stream.next();
        }
        signal?.removeEventListener('abort', stop);
        controller.close();
      }
      if (signal?.aborted) return stop();
      signal?.addEventListener('abort', stop, { once: true });
      send();
    },
    cancel() {
      clearTimeout(timer);
      signal?.removeEventListener('abort', stop);
    },
  });
  return new Response(response, {
    headers: { 'Content-Type': encoder.getContentType() },
  });
}
