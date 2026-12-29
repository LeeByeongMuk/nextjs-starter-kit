import { z } from 'zod';

/** 공개된 공지 목록에서 한 번에 보여 주는 최대 건수 */
export const NOTICE_PAGE_SIZE = 8;

export const NoticeIdSchema = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/);
export const NoticePageSchema = z.int().positive();

export const NoticeSummarySchema = z.strictObject({
  id: NoticeIdSchema,
  title: z.string().max(100).regex(/\S/),
  updatedAt: z.iso.datetime(),
});

export const NoticeSchema = NoticeSummarySchema.extend({
  body: z.string().max(20_000).regex(/\S/),
});

export const NoticeListSchema = z
  .strictObject({
    items: z.array(NoticeSummarySchema).max(NOTICE_PAGE_SIZE),
    page: NoticePageSchema,
    total: z.int().nonnegative(),
  })
  .refine(({ items, page, total }) => {
    const offset = (page - 1) * NOTICE_PAGE_SIZE;
    return (
      page <= noticePageCount(total) &&
      items.length === Math.min(NOTICE_PAGE_SIZE, total - offset) &&
      new Set(items.map(item => item.id)).size === items.length
    );
  });

export type Notice = z.infer<typeof NoticeSchema>;
export type NoticeSummary = z.infer<typeof NoticeSummarySchema>;
export type NoticeList = z.infer<typeof NoticeListSchema>;

export function noticePageCount(total: number) {
  return Math.max(1, Math.ceil(total / NOTICE_PAGE_SIZE));
}

export function noticeListPath(page = 1) {
  return `/api/notices?page=${NoticePageSchema.parse(page)}`;
}

export function noticePath(id: string) {
  return `/api/notices/${NoticeIdSchema.parse(id)}`;
}
