import { z } from 'zod';

import { DraftFormSchema } from '../model/form';

/** 공개 예제 글에서 사용자에게 필요한 안내를 추린다. */
export const posts = [
  {
    title: '계정과 로그인 흐름 확인하기',
    body: '로그인하면 게시판에 글쓰기 버튼이 나타납니다. 로그아웃하면 버튼이 사라지고 공개된 글은 계속 읽을 수 있습니다.',
    subject: '게시판 글쓰기 권한',
    notice:
      '게시글을 작성하려면 먼저 로그인해 주세요. 로그인 후 게시판에서 글쓰기 버튼을 선택하면 됩니다.\n\n로그아웃한 뒤에도 공개 게시글을 읽을 수 있습니다.',
  },
  {
    title: '검색과 분류 살펴보기',
    body: '분류를 FAQ로 고르면 해당 분류에 속한 글만 남습니다. 제목이나 본문에 쓴 단어를 검색해 보세요.',
    subject: '게시판 검색 방법',
    notice:
      '자주 묻는 질문을 보려면 게시판에서 분류를 FAQ로 선택해 주세요.\n\n제목이나 본문에 있는 단어로 원하는 글을 찾을 수 있습니다.',
  },
  {
    title: '첫 게시글을 작성해 보세요',
    body: '편집기에서 제목과 본문을 입력하고, 사진을 첨부하거나 글자에 굵은 효과를 적용해 보세요.',
    subject: '게시글 편집기 사용',
    notice:
      '게시글을 작성할 때 제목과 본문을 입력해 주세요.\n\n편집기에서는 사진을 첨부하거나 중요한 내용을 굵게 표시할 수 있습니다.',
  },
];

/** 같은 실행에서 발급한 승인 요청을 재개할 때 필요한 상태. */
export const ReviewSchema = z.strictObject({
  threadId: z.uuid(),
  interruptId: z.uuid(),
  draft: DraftFormSchema,
});

const DecisionSchema = z.discriminatedUnion('approved', [
  z.strictObject({ approved: z.literal(true), draft: DraftFormSchema }),
  z.strictObject({ approved: z.literal(false) }),
]);

/** 거절에는 초안 본문을 첨부하지 않는다. */
export type Decision = z.infer<typeof DecisionSchema>;

const EnvelopeSchema = z.strictObject({
  protocolVersion: z.literal('1.0'),
  threadId: z.uuid(),
  runId: z.uuid(),
  context: z.tuple([]),
  tools: z.tuple([]),
  messages: z.tuple([]),
});

/** 외부 도구 호출 없이 새 글을 선택하거나 앞선 요청에 답할 수 있다. */
export const RunSchema = z.union([
  EnvelopeSchema.extend({
    state: z.strictObject({}),
    forwardedProps: z.strictObject({
      post: z
        .int()
        .min(0)
        .max(posts.length - 1),
      fail: z.boolean(),
    }),
  }),
  EnvelopeSchema.extend({
    state: ReviewSchema,
    forwardedProps: z.strictObject({}),
    resume: z.tuple([
      z.strictObject({
        interruptId: z.uuid(),
        status: z.literal('resolved'),
        payload: DecisionSchema,
      }),
    ]),
  }),
]);
