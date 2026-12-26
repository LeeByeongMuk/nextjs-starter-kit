import {
  applyBoardChange,
  type BoardChange,
  BoardChangeSchema,
  type BoardWorkspace,
  BoardWorkspaceSchema,
  initialWorkspace,
} from '@entities/board';
import { readPosts } from '@entities/post';
import { BoardFeedSchema } from '@frontend-kit/core/board';
import {
  NOTICE_PAGE_SIZE,
  type NoticeSummary,
  NoticeSummarySchema,
} from '@frontend-kit/core/notices';
import { isApiMode, requestAdmin } from '@shared/api/admin';
import { readCollection, saveCollection } from '@shared/lib/collection';
import { z } from 'zod';

export interface BoardSession {
  workspace: BoardWorkspace;
  notices: NoticeSummary[];
}

const path = '/board/editor';
const key = 'board';

function localWorkspace() {
  return readCollection(key, z.array(BoardWorkspaceSchema).length(1), [
    initialWorkspace(),
  ])[0];
}

function localNotices() {
  return readPosts()
    .filter(item => item.status === 'published' && item.category === 'notice')
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, NOTICE_PAGE_SIZE)
    .map(({ id, title, updatedAt }) =>
      NoticeSummarySchema.parse({ id, title, updatedAt })
    );
}

async function readPublished(signal: AbortSignal) {
  return BoardFeedSchema.parse(await requestAdmin('/board', { signal }));
}

/** 조회 전용 계정에는 공개된 구성만 보내며 편집 API를 호출하지 않는다. */
export async function loadSession(
  readOnly: boolean,
  signal: AbortSignal
): Promise<BoardSession> {
  if (!isApiMode())
    return { workspace: localWorkspace(), notices: localNotices() };
  if (readOnly) {
    const { revision, layout, notices } = await readPublished(signal);
    return {
      workspace: {
        version: 'preview',
        draft: layout,
        versions: [{ revision, layout }],
      },
      notices: notices.items,
    };
  }
  const [data, feed] = await Promise.all([
    requestAdmin(path, { signal }),
    readPublished(signal),
  ]);
  return {
    workspace: BoardWorkspaceSchema.parse(data),
    notices: feed.notices.items,
  };
}

/** 지원 브라우저에서는 탭 간에도 버전 확인과 저장을 한 번에 실행한다. */
export async function changeBoard(input: BoardChange) {
  const change = BoardChangeSchema.parse(input);
  if (isApiMode()) {
    return BoardWorkspaceSchema.parse(
      await requestAdmin(path, {
        method: 'PUT',
        body: JSON.stringify(change),
      })
    );
  }
  function write() {
    const version = crypto.getRandomValues(new Uint32Array(4)).join('-');
    const updated = applyBoardChange(localWorkspace(), change, version);
    saveCollection(key, [updated]);
    return updated;
  }
  if (navigator.locks)
    return navigator.locks.request('frontend-kit.board', write);
  return write();
}
