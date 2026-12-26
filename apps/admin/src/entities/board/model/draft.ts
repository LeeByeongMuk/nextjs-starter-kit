import type { BoardLayout } from '@frontend-kit/core/board';
import { createContext } from 'react';

interface EditingBoard {
  version: string;
  layout: BoardLayout;
}

/** 로그인 중단 시에만 현재 탭의 메모리에 편집본과 원본 버전을 보관한다. */
export function createBoardDraft() {
  let scope: string | undefined;
  let active: EditingBoard | undefined;
  let pending: EditingBoard | undefined;
  return {
    start(next?: string) {
      if (!next || scope !== next) {
        pending = undefined;
        active = undefined;
      }
      scope = next;
    },
    interrupt() {
      if (scope && active) pending = active;
    },
    read: () => pending,
    connect(editor?: EditingBoard) {
      pending = undefined;
      active = editor;
      return () => {
        if (active === editor) active = undefined;
      };
    },
  };
}

export const BoardDraftContext = createContext<ReturnType<
  typeof createBoardDraft
> | null>(null);
