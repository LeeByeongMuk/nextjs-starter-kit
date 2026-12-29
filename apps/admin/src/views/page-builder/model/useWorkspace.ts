import {
  type BoardChange,
  BoardConflict,
  BoardDraftContext,
  type BoardWorkspace,
} from '@entities/board';
import { type BoardLayout, BoardLayoutSchema } from '@frontend-kit/core/board';
import { AdminApiError, isApiMode } from '@shared/api/admin';
import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useBlocker } from 'react-router';

import { changeBoard } from '../api/board';

interface Feedback {
  status: 'success' | 'error' | 'conflict';
  message: string;
}

function failure(error: unknown): Feedback {
  if (
    error instanceof BoardConflict ||
    (error instanceof AdminApiError && error.status === 409)
  ) {
    return {
      status: 'conflict',
      message:
        '다른 곳에서 구성이 바뀌었습니다. 필요한 내용을 복사한 뒤 최신 구성을 불러오세요.',
    };
  }
  return {
    status: 'error',
    message: isApiMode()
      ? '저장 결과를 확인할 수 없습니다. 연결을 확인한 뒤 최신 구성을 불러오세요.'
      : '저장하지 못했습니다. 브라우저의 저장 공간과 권한을 확인한 뒤 다시 시도해 주세요.',
  };
}

const messages = {
  save: '초안을 저장했습니다.',
  publish: '구성을 게시했습니다.',
  restore: '초안으로 복원했습니다. 공개하려면 게시해 주세요.',
};

function same(first: BoardLayout, second: BoardLayout) {
  return JSON.stringify(first) === JSON.stringify(second);
}

function useLeaveGuard(active: boolean) {
  const blocker = useBlocker(active);
  useEffect(() => {
    if (!active) return;
    function confirm(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', confirm);
    return () => window.removeEventListener('beforeunload', confirm);
  }, [active]);
  return blocker;
}

/** 같은 변경을 중복 요청하지 않고, 충돌이나 저장 실패 시 편집 중인 내용을 유지한다. */
export function useWorkspace(initial: BoardWorkspace) {
  const recovery = useContext(BoardDraftContext);
  const [restored] = useState(() => {
    const saved = recovery?.read();
    return saved && !same(saved.layout, initial.draft) ? saved : undefined;
  });
  const [workspace, setWorkspace] = useState(initial);
  const [draft, setDraft] = useState(restored?.layout ?? initial.draft);
  const [feedback, setFeedback] = useState<Feedback | undefined>(() => {
    if (!restored) return;
    if (restored.version !== initial.version)
      return failure(new BoardConflict());
    return {
      status: 'success',
      message: '다시 로그인하기 전에 편집하던 내용을 복구했습니다.',
    };
  });
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const dirty = !same(draft, workspace.draft);
  const version =
    workspace === initial && restored && dirty
      ? restored.version
      : workspace.version;
  useLayoutEffect(
    () => recovery?.connect(dirty ? { layout: draft, version } : undefined),
    [draft, dirty, recovery, version]
  );
  const blocker = useLeaveGuard(dirty || pending);
  const parsed = BoardLayoutSchema.safeParse(draft);
  const current = workspace.versions[0];
  const canPublish = parsed.success && !same(parsed.data, current.layout);
  const change = useCallback((layout: BoardLayout) => {
    if (busy.current) return;
    setDraft(layout);
    setFeedback(previous =>
      previous?.status === 'success' ? undefined : previous
    );
  }, []);

  async function submit(input: BoardChange) {
    if (busy.current || feedback?.status === 'conflict') return;
    busy.current = true;
    setPending(true);
    setFeedback(undefined);
    try {
      const next = await changeBoard(input);
      setWorkspace(next);
      setDraft(next.draft);
      setFeedback({ status: 'success', message: messages[input.action] });
    } catch (error) {
      setFeedback(failure(error));
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return {
    initial:
      workspace === initial && restored ? restored.layout : workspace.draft,
    draft,
    blocker,
    current,
    workspace,
    change,
    dirty,
    pending,
    feedback,
    invalid: !parsed.success,
    canPublish,
    save: (action: 'publish' | 'save', confirmed?: BoardLayout) => {
      if (action === 'publish' && (!confirmed || !same(confirmed, draft))) {
        setFeedback({
          status: 'error',
          message: '게시할 내용이 바뀌었습니다. 다시 확인해 주세요.',
        });
        return;
      }
      if (parsed.success) void submit({ action, version, layout: parsed.data });
    },
    restore: (revision: number) =>
      void submit({ action: 'restore', version, revision }),
  };
}
