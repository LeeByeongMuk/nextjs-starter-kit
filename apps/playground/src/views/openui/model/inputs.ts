import { z } from 'zod';

/** 한 번에 전송할 UTF-8 바이트 수. */
export const CHUNK_BYTES = 64;

/** 두 입력에 적용하는 모의 전송 간격. */
export const INTERVAL_MS = 150;

/** 로컬 게시판 하나만 연결한다. */
export const CATALOG_ID = 'urn:frontend-kit:board';

const MessageText = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[\p{L}\p{N} .,]+$/u);
const PostIdSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);
const ActionSchema = z.literal('togglePost');

/** OpenUI의 위치 인자 순서와 A2UI 데이터에 공통으로 쓰는 글 규격이다. */
export const PostSchema = z.strictObject({
  id: PostIdSchema,
  category: z.enum(['공지', '개발', '디자인']),
  title: MessageText,
  body: MessageText,
  action: ActionSchema,
});

/** 같은 글을 두 형식으로 직렬화하기 위한 로컬 예시다. */
export const posts = z.array(PostSchema).parse([
  {
    id: 1,
    category: '공지',
    title: '정기 점검 일정 안내',
    body: '토요일 오전 2시부터 3시까지 게시판을 점검합니다. 작성 중인 글은 미리 저장해 주세요.',
    action: 'togglePost',
  },
  {
    id: 2,
    category: '개발',
    title: '배포 전 확인할 세 가지',
    body: '테스트 결과와 환경 설정, 문제가 생겼을 때 돌아갈 버전을 확인하세요.',
    action: 'togglePost',
  },
  {
    id: 3,
    category: '디자인',
    title: '다크 모드에서 글 읽기',
    body: '기기 테마를 어둡게 바꾼 뒤 본문과 링크를 쉽게 구분할 수 있는지 살펴보세요.',
    action: 'togglePost',
  },
]);

/** A2UI가 구독할 경로는 로컬 글 목록으로 고정한다. */
export const BoardSchema = z.strictObject({ path: z.literal('/posts') });

const SurfaceSchema = z.strictObject({
  version: z.literal('1.0'),
  createSurface: z.strictObject({
    surfaceId: z.literal('board'),
    catalogId: z.literal(CATALOG_ID),
    components: z.tuple([
      BoardSchema.extend({
        id: z.literal('root'),
        component: z.literal('Board'),
      }),
    ]),
  }),
});

const UpdateSchema = z.strictObject({
  version: z.literal('1.0'),
  updateDataModel: z.strictObject({
    surfaceId: z.literal('board'),
    path: z.enum(['/posts/0', '/posts/1', '/posts/2']),
    value: PostSchema,
  }),
});

/** A2UI의 구성 요소와 글 순서를 검증한 뒤에만 SDK에 전달한다. */
export function readMessage(line: string, index: number) {
  const input: unknown = JSON.parse(line);
  if (index === 0) return SurfaceSchema.parse(input);
  const message = UpdateSchema.parse(input);
  const { path, value } = message.updateDataModel;
  if (path !== `/posts/${index - 1}` || value.id !== index) {
    throw new Error('글 순서와 위치가 다릅니다.');
  }
  return message;
}

const ContextSchema = z.strictObject({ id: PostIdSchema });
const OpenuiActionSchema = z.strictObject({
  type: ActionSchema,
  params: ContextSchema,
  humanFriendlyMessage: z.literal(''),
  formState: z.strictObject({}),
  formName: z.undefined(),
});
const A2uiActionSchema = z.strictObject({
  name: ActionSchema,
  surfaceId: z.literal('board'),
  sourceComponentId: z.literal('root'),
  timestamp: z.iso.datetime(),
  context: ContextSchema,
});

/** 각 SDK에서 허용한 본문 열기·닫기 이벤트만 확인한다. */
export function readAction(engine: Engine, input: unknown) {
  return engine === 'OpenUI'
    ? OpenuiActionSchema.safeParse(input).data
    : A2uiActionSchema.safeParse(input).data;
}

/** 동일한 속도로 재생할 두 입력 형식이다. */
export type Engine = 'OpenUI' | 'A2UI';

/** 임의의 프로그램을 받지 않고 고정된 예시와 오류 사례만 생성한다. */
export function createInputs(invalid: boolean) {
  const rows = posts.map(post =>
    invalid && post.id === 2 ? { ...post, action: 'deletePost' } : post
  );
  const openui = [
    `root = Board([${rows.map(post => `p${post.id}`).join(',')}])`,
    ...rows.map(post => {
      const args = Object.values(post).map(value => JSON.stringify(value));
      return `p${post.id} = Post(${args.join(',')})`;
    }),
  ];
  const a2ui = [
    {
      version: '1.0',
      createSurface: {
        surfaceId: 'board',
        catalogId: CATALOG_ID,
        components: [{ id: 'root', component: 'Board', path: '/posts' }],
      },
    },
    ...rows.map((value, index) => ({
      version: '1.0',
      updateDataModel: { surfaceId: 'board', path: `/posts/${index}`, value },
    })),
  ];
  const encoder = new TextEncoder();
  return {
    OpenUI: encoder.encode(openui.join('\n')),
    A2UI: encoder.encode(
      a2ui.map(message => JSON.stringify(message)).join('\n')
    ),
  };
}

/** 청크 경계에서 잘린 한글은 남은 바이트가 도착할 때까지 보류한다. */
export function readText(bytes: Uint8Array, count: number) {
  return new TextDecoder().decode(bytes.subarray(0, count), {
    stream: count < bytes.length,
  });
}
