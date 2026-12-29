import { BoardFeedSchema, defaultBoard } from '@frontend-kit/core/board';
import { fetchApi } from '@shared/lib/api';
import { connection } from 'next/server';

import BoardContent from './BoardContent';

/** 서버 주소는 브라우저로 보내지 않고 방문 시점의 게시본만 읽는다. */
export default async function BoardView() {
  await connection();
  if (!process.env.APP_API_URL?.trim()) {
    return (
      <BoardContent
        preview
        feed={{ ...defaultBoard, notices: { items: [], total: 0, page: 1 } }}
      />
    );
  }
  const feed = await fetchApi('/api/board', {
    schema: BoardFeedSchema,
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  }).catch(() => undefined);
  return <BoardContent feed={feed} />;
}
