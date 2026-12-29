import { NoticeListSchema } from '@frontend-kit/core/notices';

/** 서버 조회와 수신 이벤트 모두 첫 페이지의 공개 공지만 허용한다. */
export const LiveListResSchema = NoticeListSchema.refine(
  list => list.page === 1
);
