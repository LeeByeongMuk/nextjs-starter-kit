import { requestLocalDraft } from '@views/assistant';

/** 예시 게시글에 대한 개발용 초안 요청을 전달한다. */
export function POST(request: Request) {
  return requestLocalDraft(request);
}
