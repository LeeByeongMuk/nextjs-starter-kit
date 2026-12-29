import type { BoardLayout } from '@frontend-kit/core/board';
import { Button, ConfirmDialog, Spinner } from '@frontend-kit/ui';
import { isApiMode, useReadOnly } from '@shared/api/admin';
import { useEffect, useLayoutEffect, useState } from 'react';

import { type BoardSession, loadSession } from '../api/board';
import { useWorkspace } from '../model/useWorkspace';
import BoardEditor from './BoardEditor';

interface WorkspaceProps {
  session: BoardSession;
  reload: () => void;
}

type Confirmation =
  | { action: 'restore'; revision: number }
  | { action: 'publish'; layout: BoardLayout }
  | { action: 'reload' };

function confirmationText(pending: Confirmation) {
  if (pending.action === 'restore')
    return {
      title: `버전 ${pending.revision}을 초안으로 복원할까요?`,
      description:
        '현재 초안과 입력한 내용을 교체합니다. 게시 중인 화면은 그대로 유지됩니다.',
      confirmLabel: '초안으로 복원',
    };
  if (pending.action === 'reload')
    return {
      title: '최신 구성을 불러올까요?',
      description: '저장하지 않은 변경 사항이 사라집니다.',
      confirmLabel: '불러오기',
    };
  return {
    title: '공지 홈을 게시할까요?',
    description: isApiMode()
      ? '현재 편집한 구성이 웹과 모바일에 공개됩니다.'
      : '이 브라우저에만 게시본을 만듭니다. 외부 앱은 바뀌지 않습니다.',
    confirmLabel: '게시하기',
  };
}

function lockEditorHistory(container: HTMLDivElement | null) {
  if (!container) return;
  // WebKit은 확인창에 초점이 있어도 이전 입력란으로 실행 취소를 보낸다.
  function guard(event: InputEvent) {
    if (event.inputType === 'historyUndo' || event.inputType === 'historyRedo')
      event.preventDefault();
  }
  container.addEventListener('beforeinput', guard);
  return () => container.removeEventListener('beforeinput', guard);
}

function useEditorShortcuts(blocked: boolean) {
  useLayoutEffect(() => {
    function guard(event: KeyboardEvent) {
      const modal =
        event.target instanceof Element &&
        event.target.closest(
          'dialog[open],[role="alertdialog"],[role="dialog"]'
        );
      if (!blocked && !modal) return;
      // Puck은 편집기가 inert일 때도 document에서 실행 취소와 블록 삭제를 처리한다.
      if (
        ['Delete', 'Backspace'].includes(event.code) ||
        ((event.metaKey || event.ctrlKey) &&
          ['KeyZ', 'KeyY', 'KeyI'].includes(event.code))
      ) {
        event.stopPropagation();
      }
    }
    window.addEventListener('keydown', guard, true);
    return () => window.removeEventListener('keydown', guard, true);
  }, [blocked]);
}

function Workspace({ session, reload }: WorkspaceProps) {
  const editor = useWorkspace(session.workspace);
  const { blocker, workspace, feedback, pending, dirty, invalid } = editor;
  const [confirm, setConfirm] = useState<Confirmation>();
  const blocked = pending || !!confirm || blocker.state === 'blocked';
  useEditorShortcuts(blocked);
  const locked = pending || feedback?.status === 'conflict';

  function proceed() {
    setConfirm(undefined);
    if (confirm?.action === 'publish') editor.save('publish', confirm.layout);
    if (confirm?.action === 'restore') editor.restore(confirm.revision);
    if (confirm?.action === 'reload') reload();
  }

  return (
    <div className="space-y-6" aria-busy={pending}>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
        <p className="text-sm leading-relaxed text-muted">
          현재 게시본 {editor.current.revision} ·{' '}
          {dirty ? '저장하지 않은 변경 있음' : '저장된 구성'}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={pending}
            onClick={() =>
              dirty ? setConfirm({ action: 'reload' }) : reload()
            }
          >
            최신 구성
          </Button>
          <Button
            variant="secondary"
            disabled={locked || !dirty || invalid}
            onClick={() => editor.save('save')}
          >
            임시 저장
          </Button>
          <Button
            disabled={locked || !editor.canPublish}
            onClick={() =>
              setConfirm({ action: 'publish', layout: editor.draft })
            }
            aria-haspopup="dialog"
          >
            게시
          </Button>
        </div>
      </div>
      {feedback && (
        <p
          role={feedback.status === 'success' ? 'status' : 'alert'}
          className={
            feedback.status === 'success'
              ? 'font-medium text-accent'
              : 'font-medium text-danger'
          }
        >
          {feedback.message}
        </p>
      )}
      {invalid && (
        <p role="alert" className="text-danger">
          페이지 제목과 각 블록의 항목을 모두 채워 주세요. 블록은 1개 이상
          12개까지 넣을 수 있습니다.
        </p>
      )}
      <div inert={blocked} ref={blocked ? lockEditorHistory : undefined}>
        <BoardEditor
          key={workspace.version}
          initial={editor.initial}
          notices={session.notices}
          onChange={editor.change}
          readOnly={false}
        />
      </div>
      <section className="border-t border-line pt-6">
        <h2 className="text-xl font-semibold">게시 이력</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          최근 10개 버전에서 복원할 수 있습니다. 버전 0은 기본 구성입니다.
        </p>
        <ul className="mt-3 divide-y divide-line">
          {workspace.versions.map(({ revision, layout }) => (
            <li
              key={revision}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <span className="min-w-0 wrap-anywhere">
                <strong>버전 {revision}</strong> · {layout.title}
              </span>
              <Button
                variant="secondary"
                aria-label={`버전 ${revision} 복원`}
                aria-haspopup="dialog"
                disabled={locked}
                onClick={() => setConfirm({ action: 'restore', revision })}
              >
                복원
              </Button>
            </li>
          ))}
        </ul>
      </section>
      {confirm && (
        <ConfirmDialog
          open
          {...confirmationText(confirm)}
          onCancel={() => setConfirm(undefined)}
          onConfirm={proceed}
        />
      )}
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="편집을 마치고 나갈까요?"
        description={
          pending
            ? '저장 결과가 아직 도착하지 않았습니다.'
            : '저장하지 않은 변경 사항이 사라집니다.'
        }
        confirmLabel="나가기"
        onCancel={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      />
    </div>
  );
}

function Session({
  readOnly,
  retry,
}: {
  readOnly: boolean;
  retry: () => void;
}) {
  const [session, setSession] = useState<BoardSession>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void loadSession(readOnly, signal).then(
      next => {
        if (!signal.aborted) setSession(next);
      },
      () => {
        if (!signal.aborted) setFailed(true);
      }
    );
    return () => controller.abort();
  }, [readOnly]);

  if (failed)
    return (
      <div role="alert" className="space-y-4">
        <p>
          공지 홈을 열지 못했습니다.{' '}
          {isApiMode()
            ? '서버 연결을 확인해 주세요.'
            : '브라우저의 저장 권한과 예제 데이터를 확인해 주세요.'}
        </p>
        <Button onClick={retry}>다시 시도</Button>
      </div>
    );
  if (!session) return <Spinner />;
  if (readOnly)
    return (
      <BoardEditor
        initial={session.workspace.draft}
        notices={session.notices}
        readOnly
        onChange={() => undefined}
      />
    );
  return <Workspace session={session} reload={retry} />;
}

/** 조회 권한이 변경되면 편집기의 메모리와 미완료 요청을 분리한다. */
export default function PageBuilderView() {
  const readOnly = useReadOnly();
  const [epoch, setEpoch] = useState(0);
  return (
    <div className="space-y-6">
      <header>
        <h1 tabIndex={-1} className="text-3xl font-semibold tracking-tight">
          {readOnly ? '공지 홈 미리보기' : '공지 홈 편집'}
        </h1>
        <p className="mt-3 leading-relaxed text-muted">
          {readOnly
            ? '방문자에게 공개한 구성입니다. 관리자만 편집할 수 있습니다.'
            : isApiMode()
              ? '임시 저장한 구성은 관리자에게만 보입니다. 게시하면 웹과 모바일에 반영됩니다.'
              : '이 브라우저에서 편집과 게시를 연습할 수 있습니다. 웹과 모바일에 연결하려면 API 모드로 실행하세요.'}
        </p>
      </header>
      <Session
        key={`${readOnly}-${epoch}`}
        readOnly={readOnly}
        retry={() => setEpoch(value => value + 1)}
      />
    </div>
  );
}
