import { BoardFeedSchema } from '@frontend-kit/core/board';

import { request } from '../api/noticeService';
import { useRequest } from './useNotice';

function loadBoard(path: string, signal: AbortSignal) {
  return request(path, signal, body => BoardFeedSchema.safeParse(body).data);
}

/** 공지 홈도 공개 목록과 같은 요청 취소 및 오류 정책을 따른다. */
export function useBoard() {
  return useRequest('/api/board', loadBoard);
}
