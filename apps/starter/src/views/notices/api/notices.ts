import 'server-only';

import {
  noticeListPath,
  NoticeListSchema,
  noticePageCount,
  noticePath,
  NoticeSchema,
} from '@frontend-kit/core/notices';
import { fetchApi } from '@shared/lib/api';

function readOptions() {
  return { cache: 'no-store', signal: AbortSignal.timeout(15_000) } as const;
}

/** 화면에는 서버 주소 대신 연결 설정 여부만 전달한다. */
export function hasNoticeApi() {
  return Boolean(process.env.APP_API_URL?.trim());
}

/** 마지막 페이지를 넘어선 요청만 서버가 마지막 페이지로 보정할 수 있다. */
export function fetchNotices(page: number) {
  return fetchApi(noticeListPath(page), {
    ...readOptions(),
    schema: NoticeListSchema.refine(
      list => list.page === Math.min(page, noticePageCount(list.total))
    ),
  });
}

/** 공개 상세 경로와 본문의 공지 식별자가 일치하는지 확인한다. */
export function fetchNotice(id: string) {
  return fetchApi(noticePath(id), {
    ...readOptions(),
    schema: NoticeSchema.refine(notice => notice.id === id),
  });
}
