import { HttpAgent, randomUUID } from '@ag-ui/client';

import { DraftFormSchema } from '../model/form';
import { readDrafts, saveDraft } from '../model/storage';
import { createSession } from './agent';
import { mockRequest } from './mockAgent';
import { RunSchema } from './types';

const threadId = randomUUID();
const interruptId = randomUUID();
const draft = { title: '검색 방법 안내', body: '검색어를 입력해 주세요.' };
const response = {
  interruptId,
  status: 'resolved',
  payload: { approved: true, draft },
};
const request = {
  protocolVersion: '1.0',
  threadId,
  runId: randomUUID(),
  state: { threadId, interruptId, draft },
  messages: [],
  tools: [],
  context: [],
  forwardedProps: {},
  resume: [response],
};

it.each([
  { title: { '@call': 'publish' } },
  { title: '다른\n제목' },
  { title: '글'.repeat(101) },
  { body: '내용'.repeat(10_001) },
  { body: 'javascript:alert(1)' },
  { body: '<img src="https://example.com">' },
  { component: 'Link', url: 'https://example.com' },
  { action: 'publish' },
])('주입하거나 길이를 초과한 초안을 거절한다 %#', patch => {
  expect(DraftFormSchema.safeParse({ ...draft, ...patch }).success).toBe(false);
});

it.each([
  { tools: [{ name: 'publish' }] },
  { resume: [response, response] },
  { resume: [{ ...response, payload: { approved: 'true', draft } }] },
  { resume: [{ ...response, payload: { approved: false, draft } }] },
  {
    resume: [
      { ...response, payload: { approved: true, draft, publish: true } },
    ],
  },
])('허용한 승인 응답과 다른 메시지는 처리하지 않는다 %j', patch => {
  expect(RunSchema.safeParse({ ...request, ...patch }).success).toBe(false);
});

it('다른 스레드와 이전 실행의 승인을 거절한다', async () => {
  for (const patch of [
    { threadId: randomUUID() },
    { runId: interruptId },
    { resume: [{ ...response, interruptId: randomUUID() }] },
  ]) {
    const result = await mockRequest('', {
      body: JSON.stringify({ ...request, ...patch }),
    });
    const stream = await result.text();
    expect(stream).toContain('RUN_ERROR');
    expect(stream).not.toContain('RUN_FINISHED');
  }
});

it('모의 에이전트가 보내는 확인 요청이 현재 실행에 속하지 않으면 편집을 열지 않는다', async () => {
  const original = HttpAgent.prototype.runAgent;
  jest
    .spyOn(HttpAgent.prototype, 'runAgent')
    .mockImplementationOnce(async function (this: HttpAgent, ...args) {
      const result = await original.apply(this, args);
      this.pendingInterrupts[0].id = randomUUID();
      return result;
    });
  const session = createSession(jest.fn(), jest.fn());
  await expect(session.request(0, false)).rejects.toThrow(
    '승인 요청이 일치하지 않습니다.'
  );
});

it('같은 승인 재전송과 손상된 보관본 덮어쓰기를 차단한다', () => {
  const entry = { id: interruptId, draft };
  const writes = jest.spyOn(Storage.prototype, 'setItem');
  saveDraft(entry);
  saveDraft(entry);
  expect(writes).toHaveBeenCalledTimes(1);
  const [key, data] = writes.mock.calls[0];
  expect(readDrafts(data)).toEqual([entry]);
  sessionStorage.setItem(key, 'invalid');
  expect(() => saveDraft(entry)).toThrow('보관한 초안을 읽을 수 없습니다.');
  expect(sessionStorage.getItem(key)).toBe('invalid');
});

it('대기 중이지 않은 승인이나 이미 처리한 응답을 다시 보내지 않는다', async () => {
  const session = createSession(jest.fn(), jest.fn());
  const rejection = { approved: false } as const;
  await expect(session.decide(interruptId, rejection)).rejects.toThrow(
    '대기 중인 승인 요청이 아닙니다.'
  );
  const review = await session.request(1, false);
  await session.decide(review.interruptId, rejection);
  await expect(session.decide(review.interruptId, rejection)).rejects.toThrow(
    '대기 중인 승인 요청이 아닙니다.'
  );
});
