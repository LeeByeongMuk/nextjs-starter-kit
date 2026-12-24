import { createContext } from 'react';

import type { Post, PostFormInput } from './form';

interface PostDraft {
  original?: Post;
  fields: PostFormInput;
  requestId?: string;
}

/** 인증이 끊긴 탭에서만 같은 운영자가 편집을 이어갈 수 있다. */
export function createPostDraft() {
  let scope: string | undefined;
  let pending: PostDraft | undefined;
  let capture: (() => PostDraft | undefined) | undefined;

  return {
    start(next?: string) {
      if (!next || next !== scope) pending = undefined;
      scope = next;
    },
    interrupt() {
      // 재인증 뒤 글을 다시 조회하는 동안에는 이전 초안이 아직 편집기에 연결되지 않는다.
      if (scope && capture) pending = capture();
    },
    readMissing(id: string) {
      if (scope && pending?.original?.id === id) return pending.fields;
    },
    connect(
      id: string | undefined,
      read: () => PostDraft | undefined,
      restore: (draft: PostDraft) => void
    ) {
      capture = read;
      if (pending && pending.original?.id === id) restore(pending);
      pending = undefined;
      return () => {
        if (capture === read) capture = undefined;
      };
    },
  };
}

export const PostDraftContext = createContext<ReturnType<
  typeof createPostDraft
> | null>(null);
