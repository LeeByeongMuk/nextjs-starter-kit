'use client';

import { ConfirmDialog } from '@frontend-kit/ui';
import { useEffect, useRef, useState } from 'react';

import { posts } from '../api/types';
import useAssistant from '../model/useAssistant';
import styles from './AssistantView.module.css';
import DraftReview from './DraftForm';

const messages = {
  idle: '',
  running: '작성을 준비하고 있습니다.',
  stopped: '작성을 중단했습니다. 이번 초안은 저장되지 않았습니다.',
  failed: '초안을 완성하지 못했습니다. 다시 시도해 주세요.',
  simulated: '예시 오류를 재현했습니다. 다시 시도해 주세요.',
  busy: '다른 초안을 작성하고 있습니다. 작성이 끝나면 다시 시도해 주세요.',
  unavailable:
    '초안을 완성하지 못했습니다. 이 화면을 127.0.0.1 주소로 열었는지, 로컬 Ollama 실행 상태와 모델 설치를 확인한 뒤 다시 시도해 주세요.',
  review: '승인 대기 중입니다. 제목과 본문을 검토하고 수정해 주세요.',
  deciding: '응답을 확인하고 있습니다.',
  rejected: '초안을 거절했습니다. 이 초안은 저장되지 않았습니다.',
  saved: '이 탭에 초안을 저장했습니다.',
  discarded: '저장하지 않은 초안을 버렸습니다.',
  unsaved:
    '이 탭에 저장하지 못했습니다. 아래 내용을 복사하거나 다시 저장해 주세요.',
};

function progress(
  phase: ReturnType<typeof useAssistant>['phase'],
  step: string
) {
  if (phase.name === 'failed' && phase.reason) return messages[phase.reason];
  if (phase.name === 'running' && step) return `${step} 중…`;
  return messages[phase.name];
}

/** AG-UI의 실행과 승인, A2UI 미리보기를 체험한다. */
export default function AssistantView({ model }: { model?: string }) {
  const [post, setPost] = useState(0);
  const [discardId, setDiscardId] = useState<string>();
  const {
    phase,
    step,
    events,
    saved,
    start,
    stop,
    decide,
    retrySave,
    discard,
  } = useAssistant(Boolean(model));
  const startButton = useRef<HTMLButtonElement>(null);
  const stopButton = useRef<HTMLButtonElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const busy =
    phase.name === 'running' ||
    phase.name === 'review' ||
    phase.name === 'deciding' ||
    phase.name === 'unsaved';
  const confirming = phase.name === 'unsaved' && phase.entry.id === discardId;
  const failed = phase.name === 'failed' || phase.name === 'unsaved';
  const retry = phase.name === 'failed' || phase.name === 'stopped';

  useEffect(() => {
    if (phase.name === 'running') stopButton.current?.focus();
    else if (phase.name === 'review' || phase.name === 'unsaved')
      status.current?.focus();
    else if (phase.name !== 'idle' && phase.name !== 'deciding')
      startButton.current?.focus();
  }, [phase.name]);

  const content = (
    <div className={styles.assistant}>
      <h1 tabIndex={-1}>공지 초안 도우미</h1>
      <p className={styles.lead}>
        {model
          ? `내 컴퓨터의 ${model} 모델이 아래 예시 게시글만 읽고 공지를 작성합니다. `
          : '모의 에이전트가 예시 게시글을 공지로 바꿉니다. '}
        승인한 초안은 이 탭에만 저장되며 게시되지 않습니다.
      </p>

      <label htmlFor="assistant-post">원본 게시글</label>
      <select
        id="assistant-post"
        name="post"
        autoComplete="off"
        value={post}
        disabled={busy}
        onChange={event => setPost(Number(event.target.value))}
      >
        {posts.map(({ title }, index) => (
          <option key={title} value={index}>
            {title}
          </option>
        ))}
      </select>
      <p className={styles.source}>{posts[post].body}</p>

      {!busy && (
        <div className={styles.actions}>
          <button
            ref={startButton}
            type="button"
            className={styles.primary}
            onClick={() => start(post, false)}
          >
            {retry ? '다시 시도' : '초안 작성'}
          </button>
          <button type="button" onClick={() => start(post, true)}>
            오류 재현
          </button>
        </div>
      )}

      <p
        ref={status}
        className={styles.status}
        tabIndex={-1}
        role={failed ? 'alert' : 'status'}
      >
        {progress(phase, step)}
      </p>
      {phase.name === 'running' && (
        <button ref={stopButton} type="button" onClick={stop}>
          작성 중단
        </button>
      )}

      {(phase.name === 'review' || phase.name === 'deciding') && (
        <DraftReview
          key={phase.interruptId}
          draft={phase.draft}
          busy={phase.name === 'deciding'}
          onDecide={decide}
        />
      )}
      {phase.name === 'unsaved' && (
        <>
          <article>
            <h2>{phase.entry.draft.title}</h2>
            <p>{phase.entry.draft.body}</p>
          </article>
          <div className={styles.actions}>
            <button type="button" onClick={retrySave}>
              다시 저장
            </button>
            <button type="button" onClick={() => setDiscardId(phase.entry.id)}>
              저장하지 않은 초안 버리기
            </button>
          </div>
        </>
      )}

      {saved.length > 0 && (
        <section className={styles.archive} aria-labelledby="saved-drafts">
          <h2 id="saved-drafts">보관한 초안 {saved.length}건</h2>
          <p>탭을 닫으면 보관한 초안이 사라집니다.</p>
          {saved.map(({ id, draft }) => (
            <details key={id}>
              <summary>{draft.title}</summary>
              <p>{draft.body}</p>
            </details>
          ))}
        </section>
      )}

      {events.length > 0 && (
        <details className={styles.events}>
          <summary>AG-UI 실행 기록</summary>
          <ol>
            {events.map((event, index) => (
              <li key={index}>
                <code>{event}</code>
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );

  return (
    <>
      {content}
      <ConfirmDialog
        open={confirming}
        title="저장하지 않은 초안을 버릴까요?"
        description="버린 초안은 복구할 수 없습니다."
        confirmLabel="버리기"
        onCancel={() => setDiscardId(undefined)}
        onConfirm={() => {
          if (confirming) discard();
          setDiscardId(undefined);
        }}
      />
    </>
  );
}
