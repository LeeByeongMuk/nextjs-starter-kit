import { NOTICE_PAGE_SIZE, NoticeListSchema } from '@frontend-kit/core/notices';
import { z } from 'zod';

const heading = z.string().trim().min(1).max(80);
const body = z.string().trim().min(1).max(600);
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);

const BoardBlockSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    id,
    kind: z.literal('banner'),
    heading,
    body,
    tone: z.enum(['accent', 'plain']),
  }),
  z.strictObject({
    id,
    kind: z.literal('notices'),
    heading,
    count: z.int().min(1).max(NOTICE_PAGE_SIZE),
  }),
  z.strictObject({ id, kind: z.literal('text'), heading, body }),
  z.strictObject({
    id,
    kind: z.literal('link'),
    label: z.string().trim().min(1).max(48),
    destination: z.enum(['notices', 'home']),
  }),
]);

/** 편집기와 두 클라이언트가 읽을 수 있는 순서 있는 구성이다. */
export const BoardLayoutSchema = z.strictObject({
  title: heading,
  blocks: z
    .array(BoardBlockSchema)
    .min(1)
    .max(12)
    .refine(
      blocks => new Set(blocks.map(block => block.id)).size === blocks.length,
      '구성 요소의 식별자가 중복되었습니다.'
    ),
});

export const PublishedBoardSchema = z.strictObject({
  revision: z.int().nonnegative(),
  layout: BoardLayoutSchema,
});

/** 공지 홈에는 게시된 구성과 공개 공지 첫 페이지의 요약만 담는다. */
export const BoardFeedSchema = PublishedBoardSchema.extend({
  notices: NoticeListSchema.safeExtend({ page: z.literal(1) }),
});

export type BoardLayout = z.infer<typeof BoardLayoutSchema>;
export type BoardBlock = z.infer<typeof BoardBlockSchema>;
export type PublishedBoard = z.infer<typeof PublishedBoardSchema>;
export type BoardFeed = z.infer<typeof BoardFeedSchema>;
export type BlockProps<Kind extends BoardBlock['kind']> = Extract<
  BoardBlock,
  { kind: Kind }
>;

export const defaultBoard: PublishedBoard = {
  revision: 0,
  layout: {
    title: '공지 홈',
    blocks: [
      {
        id: 'intro',
        kind: 'banner',
        heading: '새 소식',
        body: '서비스 변경 사항과 점검 일정을 확인하세요.',
        tone: 'accent',
      },
      { id: 'latest', kind: 'notices', heading: '최근 공지', count: 4 },
      {
        id: 'all',
        kind: 'link',
        label: '모든 공지 보기',
        destination: 'notices',
      },
    ],
  },
};

/** 원격 입력을 렌더러의 동작·표현식으로 해석하지 않도록 허용한 필드로만 트리를 만든다. */
export function boardSpec(input: BoardFeed) {
  const { layout, notices } = BoardFeedSchema.parse(input);
  const root = 'board';
  const children: string[] = [];
  const elements: Record<
    string,
    {
      type: string;
      props: Record<string, unknown>;
      children?: string[];
    }
  > = {
    [root]: { type: 'board', props: { title: layout.title }, children },
  };
  for (const block of layout.blocks) {
    const key = `block-${block.id}`;
    children.push(key);
    elements[key] = {
      type: block.kind,
      props:
        block.kind === 'notices'
          ? { ...block, items: notices.items.slice(0, block.count) }
          : block,
    };
  }
  return { root, elements };
}
