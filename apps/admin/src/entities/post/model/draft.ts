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
      if (scope) pending = capture?.();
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
