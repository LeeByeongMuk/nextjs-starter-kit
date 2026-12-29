import { z } from 'zod';

import { CATEGORIES, SearchFormSchema } from './form';

export const CATALOG_ID = 'urn:frontend-kit:posts';
const ACTION = 'filterPosts';

const TextSchema = z
  .string()
  .trim()
  .min(1)
  .max(60)
  .regex(/^[\p{L}\p{N} ]+$/u);

export const CardSchema = z.strictObject({
  input: z.strictObject({ label: TextSchema }),
  select: z.strictObject({ label: TextSchema }),
  button: z.strictObject({ label: TextSchema, actionName: z.literal(ACTION) }),
});
export const TableSchema = z.strictObject({
  label: TextSchema,
  dataPath: z.literal('/rows'),
});

export const RowsSchema = z
  .array(
    z.strictObject({
      id: z.int().positive(),
      category: z.enum(CATEGORIES),
      title: TextSchema,
      author: TextSchema,
    })
  )
  .max(20);

const RowsMessageSchema = z.strictObject({
  version: z.literal('1.0'),
  updateDataModel: z.strictObject({
    surfaceId: z.literal('results'),
    path: z.literal('/rows'),
    value: RowsSchema,
  }),
});

function createSurfaceSchema(id: 'search' | 'results') {
  return z.strictObject({
    version: z.literal('1.0'),
    createSurface: z.strictObject({
      surfaceId: z.literal(id),
      catalogId: z.literal(CATALOG_ID),
    }),
  });
}

export const MessagesSchema = z.tuple([
  createSurfaceSchema('search'),
  z.strictObject({
    version: z.literal('1.0'),
    updateComponents: z.strictObject({
      surfaceId: z.literal('search'),
      components: z.tuple([
        CardSchema.extend({
          id: z.literal('root'),
          component: z.literal('SearchCard'),
        }),
      ]),
    }),
  }),
  createSurfaceSchema('results'),
  z.strictObject({
    version: z.literal('1.0'),
    updateComponents: z.strictObject({
      surfaceId: z.literal('results'),
      components: z.tuple([
        TableSchema.extend({
          id: z.literal('root'),
          component: z.literal('PostTable'),
        }),
      ]),
    }),
  }),
  RowsMessageSchema,
]);

export const messages = MessagesSchema.parse([
  {
    version: '1.0',
    createSurface: { surfaceId: 'search', catalogId: CATALOG_ID },
  },
  {
    version: '1.0',
    updateComponents: {
      surfaceId: 'search',
      components: [
        {
          id: 'root',
          component: 'SearchCard',
          input: { label: '제목 검색' },
          select: { label: '분류' },
          button: { label: '검색', actionName: ACTION },
        },
      ],
    },
  },
  {
    version: '1.0',
    createSurface: { surfaceId: 'results', catalogId: CATALOG_ID },
  },
  {
    version: '1.0',
    updateComponents: {
      surfaceId: 'results',
      components: [
        {
          id: 'root',
          component: 'PostTable',
          label: '검색 결과',
          dataPath: '/rows',
        },
      ],
    },
  },
  {
    version: '1.0',
    updateDataModel: {
      surfaceId: 'results',
      path: '/rows',
      value: [
        {
          id: 5,
          category: '공지',
          title: '정기 배포 일정 안내',
          author: '김지수',
        },
        {
          id: 4,
          category: '개발',
          title: '배포 전 확인할 세 가지',
          author: '박하준',
        },
        {
          id: 3,
          category: '디자인',
          title: '다크 모드 색상 조정하기',
          author: '이나영',
        },
        {
          id: 2,
          category: '개발',
          title: 'React 검색 폼 테스트',
          author: '최도윤',
        },
        {
          id: 1,
          category: '공지',
          title: '새 팀원을 위한 게시판 사용법',
          author: '김지수',
        },
      ],
    },
  },
]);

const ActionSchema = z.strictObject({
  name: z.literal(ACTION),
  sourceComponentId: z.literal('root'),
  surfaceId: z.literal('search'),
  timestamp: z.iso.datetime(),
  context: SearchFormSchema,
});

export function filterPosts(event: unknown) {
  const action = ActionSchema.safeParse(event);
  if (!action.success) return null;
  const { category, keyword } = action.data.context;
  const rows = messages[4].updateDataModel.value.filter(
    row =>
      (category === '전체' || row.category === category) &&
      row.title.toLowerCase().includes(keyword.toLowerCase())
  );
  const response = RowsMessageSchema.parse({
    version: '1.0',
    updateDataModel: { surfaceId: 'results', path: '/rows', value: rows },
  });
  return { event: action.data, response };
}
