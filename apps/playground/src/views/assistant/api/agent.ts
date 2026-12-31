import { HttpAgent, randomUUID, type RunAgentParameters } from '@ag-ui/client';
import { z } from 'zod';

import { mockRequest, steps } from './mockAgent';
import { type Decision, ReviewSchema } from './types';

/** 실행 식별자, 단계와 승인 응답이 같은 작업에 속하는지 확인한다. */
export function createSession(
  onEvent: (name: string) => void,
  onStep: (step: string) => void,
  local = false
) {
  const agent = new HttpAgent({
    url: 'mock://assistant',
    fetch: (url, init) => mockRequest(url, init, local),
  });
  let issue: 'busy' | 'unavailable' | undefined;

  async function run(parameters: RunAgentParameters) {
    issue = undefined;
    const runId = randomUUID();
    let finished = false;
    const { result } = await agent.runAgent(
      { ...parameters, runId },
      {
        onEvent({ event }) {
          onEvent(event.type);
        },
        onStepStartedEvent({ event }) {
          onStep(z.enum(steps).parse(event.stepName));
        },
        onRunErrorEvent({ event }) {
          if (event.code === 'BUSY') issue = 'busy';
          if (event.code === 'UNAVAILABLE') issue = 'unavailable';
        },
        onRunFinishedEvent({ event, outcome }) {
          finished =
            event.threadId === agent.threadId &&
            event.runId === runId &&
            outcome === (parameters.resume ? 'success' : 'interrupt');
        },
      }
    );
    if (!finished) throw new Error('실행 결과를 확인할 수 없습니다.');
    return { runId, result };
  }

  return {
    abort: () => agent.abortRun(),
    issue: () => issue,
    async request(post: number, fail: boolean) {
      const { runId } = await run({ forwardedProps: { post, fail } });
      const review = ReviewSchema.parse(agent.state);
      const [interrupt] = agent.pendingInterrupts;
      if (
        review.threadId !== agent.threadId ||
        review.interruptId !== runId ||
        agent.pendingInterrupts.length !== 1 ||
        interrupt.id !== runId ||
        interrupt.reason !== 'confirmation'
      ) {
        throw new Error('승인 요청이 일치하지 않습니다.');
      }
      return review;
    },
    async decide(interruptId: string, payload: Decision) {
      if (agent.isRunning || agent.pendingInterrupts[0]?.id !== interruptId) {
        throw new Error('대기 중인 승인 요청이 아닙니다.');
      }
      const { result } = await run({
        resume: [{ interruptId, status: 'resolved', payload }],
      });
      z.strictObject({
        interruptId: z.literal(interruptId),
        approved: z.literal(payload.approved),
      }).parse(result);
    },
  };
}
