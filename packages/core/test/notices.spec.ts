import {
  NOTICE_PAGE_SIZE,
  noticeListPath,
  NoticeListSchema,
  noticePageCount,
  noticePath,
  NoticeSchema,
} from '@frontend-kit/core/notices';

const summary = {
  id: 'id-2_4',
  title: '휴무 안내',
  updatedAt: '2026-12-22T05:00:00.000Z',
};
const notice = { ...summary, body: '예정일에 다시 만나요.' };

test('목록과 상세의 공개 필드만 허용한다', () => {
  expect(NoticeSchema.parse(notice)).toEqual(notice);
  expect(
    NoticeListSchema.parse({ items: [summary], page: 1, total: 1 }).items[0]
  ).toEqual(summary);
  expect(
    NoticeListSchema.safeParse({ items: [notice], page: 1, total: 1 }).success
  ).toBe(false);
  for (const extra of [
    { author: '작성자' },
    { version: '내부 정보' },
    { status: 'draft' },
    { body: ' ' },
    { title: '가'.repeat(101) },
    { body: '가'.repeat(20_001) },
    { updatedAt: '다음 주' },
  ]) {
    expect(NoticeSchema.safeParse({ ...notice, ...extra }).success).toBe(false);
  }
});

test('빈 목록과 마지막 페이지에서 개수를 검증한다', () => {
  expect(noticePageCount(0)).toBe(1);
  expect(noticePageCount(NOTICE_PAGE_SIZE)).toBe(1);
  expect(
    NoticeListSchema.safeParse({ items: [], page: 1, total: 0 }).success
  ).toBe(true);
  expect(
    NoticeListSchema.safeParse({
      items: [summary],
      page: 2,
      total: NOTICE_PAGE_SIZE + 1,
    }).success
  ).toBe(true);
  for (const data of [
    { items: [], page: 2, total: 0 },
    { items: [], page: 1, total: 1 },
    { items: [summary, summary], page: 1, total: 2 },
    { items: [summary], page: 1, total: NOTICE_PAGE_SIZE + 1 },
    { items: [summary], page: 1, total: 1, revision: '내부 버전' },
  ])
    expect(NoticeListSchema.safeParse(data).success).toBe(false);
});

test('정수 페이지와 단일 경로 식별자만 허용한다', () => {
  expect(noticeListPath()).toBe('/api/notices?page=1');
  expect(noticeListPath(2)).toBe('/api/notices?page=2');
  expect(noticePath(summary.id)).toBe('/api/notices/id-2_4');
  for (const page of [0, -1, 1.5, NaN, Number.MAX_SAFE_INTEGER + 1])
    expect(() => noticeListPath(page)).toThrow();
  for (const id of [
    '',
    'a'.repeat(129),
    '../posts',
    '?page=2',
    'abc#x',
    '%2f',
    '1\n',
  ])
    expect(() => noticePath(id)).toThrow();
});
