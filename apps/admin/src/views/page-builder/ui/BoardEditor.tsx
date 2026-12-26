import type { BoardLayout } from '@frontend-kit/core/board';
import type { NoticeSummary } from '@frontend-kit/core/notices';
import { createUsePuck, Drawer, Puck, Render } from '@puckeditor/core';
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Monitor,
  Plus,
  Redo2,
  Smartphone,
  Trash2,
  Undo2,
} from 'lucide-react';
import { useId, useState } from 'react';

import { type BoardConfig, boardLayout, editorData } from '../lib/editorData';
import { boardConfig, BoardNotices } from './BoardBlocks';

interface BoardEditorProps {
  initial: BoardLayout;
  notices: NoticeSummary[];
  onChange: (layout: BoardLayout) => void;
  readOnly: boolean;
}

const useBoard = createUsePuck<BoardConfig>();
// Puck의 최상위 슬롯에서만 블록을 추가하고 이동한다.
const zone = 'root:default-zone';
const kinds = ['banner', 'notices', 'text', 'link'] as const;
const iconButton =
  'grid size-11 shrink-0 place-items-center rounded text-muted enabled:hover:bg-accent-soft enabled:hover:text-accent focus-visible:-outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

function BlockPanel() {
  const selectorId = useId();
  const dispatch = useBoard(state => state.dispatch);
  const content = useBoard(state => state.appState.data.content);
  const selected = useBoard(
    state => state.appState.ui.itemSelector?.index ?? -1
  );
  const history = useBoard(state => state.history);
  const full = content.length >= 12;

  function select(index: number) {
    dispatch({
      type: 'setUi',
      ui: { itemSelector: index < 0 ? null : { index, zone } },
    });
  }

  function move(index: number) {
    dispatch({
      type: 'reorder',
      sourceIndex: selected,
      destinationIndex: index,
      destinationZone: zone,
    });
    select(index);
  }

  return (
    <section aria-label="블록 편집" className="min-w-0">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-semibold">
          블록 추가{' '}
          <span className="text-sm font-normal text-muted tabular-nums">
            {content.length} / 12
          </span>
        </h2>
        <div className="flex">
          <button
            aria-label="실행 취소"
            title="실행 취소"
            type="button"
            disabled={!history.hasPast}
            onClick={history.back}
            className={iconButton}
          >
            <Undo2 aria-hidden size={18} />
          </button>
          <button
            aria-label="다시 실행"
            title="다시 실행"
            type="button"
            disabled={!history.hasFuture}
            onClick={history.forward}
            className={iconButton}
          >
            <Redo2 aria-hidden size={18} />
          </button>
        </div>
      </div>
      <Drawer>
        <div className="grid grid-cols-2 gap-2">
          {kinds.map(kind => {
            const label = boardConfig.components[kind].label;
            return (
              <div
                className="flex items-center justify-between rounded border border-line bg-surface"
                key={kind}
              >
                <Drawer.Item name={kind} isDragDisabled={full}>
                  {() => (
                    <span
                      className={`flex min-h-11 items-center gap-1 ps-1 text-sm ${full ? 'cursor-not-allowed text-muted' : 'cursor-grab hover:text-accent'}`}
                    >
                      <GripVertical aria-hidden size={16} />
                      {label}
                    </span>
                  )}
                </Drawer.Item>
                <button
                  type="button"
                  aria-label={`${label} 추가`}
                  title={`${label} 추가`}
                  disabled={full}
                  className={iconButton}
                  onClick={() => {
                    dispatch({
                      type: 'insert',
                      componentType: kind,
                      destinationIndex: content.length,
                      destinationZone: zone,
                    });
                    select(content.length);
                  }}
                >
                  <Plus aria-hidden size={18} />
                </button>
              </div>
            );
          })}
        </div>
      </Drawer>
      <p className="mt-2 text-sm text-muted">
        {full
          ? '블록은 12개까지 추가할 수 있습니다.'
          : '블록을 미리보기로 끌거나 추가 버튼을 누르세요.'}
      </p>
      <div className="mt-5 border-t border-line pt-4">
        <label htmlFor={selectorId} className="block text-sm font-semibold">
          편집할 블록
        </label>
        <select
          id={selectorId}
          name="block"
          autoComplete="off"
          className="mt-1 block min-h-12 w-full min-w-0 rounded border border-line bg-surface text-base font-normal text-ink"
          value={selected}
          onChange={event => select(Number(event.target.value))}
        >
          <option value={-1}>페이지 설정</option>
          {content.map(({ type, props }, index) => (
            <option key={props.id} value={index}>
              {index + 1}. {boardConfig.components[type].label} ·{' '}
              {'heading' in props ? props.heading : props.label}
            </option>
          ))}
        </select>
      </div>
      <p aria-live="polite" className="sr-only">
        {content.length}개 블록 중{' '}
        {content[selected]
          ? `${selected + 1}번째 블록 선택`
          : '페이지 설정 선택'}
      </p>
      {content[selected] && (
        <div className="mt-1 flex items-center">
          <button
            className={iconButton}
            aria-label="위로 이동"
            title="위로 이동"
            type="button"
            disabled={selected === 0}
            onClick={() => move(selected - 1)}
          >
            <ArrowUp aria-hidden size={18} />
          </button>
          <button
            className={iconButton}
            aria-label="아래로 이동"
            title="아래로 이동"
            type="button"
            disabled={selected === content.length - 1}
            onClick={() => move(selected + 1)}
          >
            <ArrowDown aria-hidden size={18} />
          </button>
          <button
            className="ms-auto inline-flex min-h-11 items-center gap-1 rounded px-2 text-sm text-danger hover:bg-danger/10"
            type="button"
            onClick={() => {
              dispatch({ type: 'remove', index: selected, zone });
              select(Math.min(selected, content.length - 2));
            }}
          >
            <Trash2 aria-hidden size={16} />
            블록 삭제
          </button>
        </div>
      )}
      <Puck.Fields wrapFields={false} />
    </section>
  );
}

function Preview() {
  const [mobile, setMobile] = useState(
    () => window.matchMedia('(max-width: 639px)').matches
  );
  const empty = useBoard(state => state.appState.data.content.length === 0);
  return (
    <section className="min-w-0" aria-label="공지 홈 미리보기">
      <div className="mb-2 flex flex-wrap items-center justify-between">
        <h2 className="font-semibold">미리보기</h2>
        <div className="flex" role="group" aria-label="미리보기 화면 너비">
          {(
            [
              ['데스크톱', Monitor, false],
              ['모바일', Smartphone, true],
            ] as const
          ).map(([label, Icon, narrow]) => (
            <button
              key={label}
              type="button"
              aria-pressed={mobile === narrow}
              className="inline-flex min-h-11 items-center gap-1.5 rounded px-2 text-sm text-muted hover:text-accent aria-pressed:bg-accent-soft aria-pressed:font-semibold aria-pressed:text-accent"
              onClick={() => setMobile(narrow)}
            >
              <Icon aria-hidden size={17} />
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-auto">
        <div
          className={`mx-auto min-h-96 rounded border border-line bg-surface ${mobile ? 'max-w-[390px]' : 'min-w-[32rem] @lg:min-w-0'}`}
        >
          <Puck.Preview />
          {empty && (
            <p className="px-4 pb-4 text-muted">블록을 하나 이상 추가하세요.</p>
          )}
        </div>
      </div>
    </section>
  );
}

/** 상위 화면이 저장과 게시를 관리하며 새 구성을 열 때 key를 바꾼다. */
export default function BoardEditor({
  initial,
  notices,
  onChange,
  readOnly,
}: BoardEditorProps) {
  const data = editorData(initial);
  return (
    <BoardNotices value={notices}>
      {readOnly ? (
        <section
          aria-label="공지 홈 미리보기"
          className="mx-auto max-w-[760px] rounded border border-line bg-surface"
        >
          <Render config={boardConfig} data={data} />
        </section>
      ) : (
        <div className="@container [--puck-font-family:var(--font-sans)] [--puck-color-interactive:var(--accent)] [--puck-color-selection-border:var(--accent)] [--puck-color-focus-ring:var(--accent)] [--puck-actionbar-action-space:14px] [--puck-actionbar-color-bg:var(--ink)] [--puck-actionbar-color-text:var(--surface)]">
          <Puck
            config={boardConfig}
            data={data}
            onChange={next => onChange(boardLayout(next))}
            iframe={{ enabled: false }}
            permissions={{ duplicate: false }}
            dictionary={{
              'action-delete': '삭제',
              'action-drag': '끌어서 순서 변경',
              'label-page': '페이지 설정',
            }}
          >
            <div className="grid gap-6 p-2 @3xl:grid-cols-[17.5rem_minmax(0,1fr)]">
              <BlockPanel />
              <Preview />
            </div>
          </Puck>
        </div>
      )}
    </BoardNotices>
  );
}
