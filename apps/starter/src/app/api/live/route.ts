import { openNoticeStream } from '@views/live';

/** 해당 연결이 끝날 때 서버의 공지 조회도 중단한다. */
export function GET(request: Request) {
  return openNoticeStream(request);
}
