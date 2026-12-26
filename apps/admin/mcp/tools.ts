import { NoticeIdSchema, NoticePageSchema } from '@frontend-kit/core/notices';
import { z } from 'zod';

export const resourceUri = 'ui://notices/index.html';

export const ListNoticesReqSchema = z.strictObject({
  page: NoticePageSchema.default(1),
  query: z.string().max(100).trim().default(''),
});
export const GetNoticeReqSchema = z.strictObject({ id: NoticeIdSchema });

export const ToolCallSchema = z.discriminatedUnion('name', [
  z.strictObject({
    name: z.literal('list_notices'),
    arguments: ListNoticesReqSchema,
  }),
  z.strictObject({
    name: z.literal('get_notice'),
    arguments: GetNoticeReqSchema,
  }),
]);

export type ToolCall = z.input<typeof ToolCallSchema>;
export type NoticeFilter = z.infer<typeof ListNoticesReqSchema>;
export const firstPage: ToolCall = { name: 'list_notices', arguments: {} };
