'use client';

import { A2uiSurface } from '@a2ui/react';
import { useRef } from 'react';

import { CHUNK_BYTES, INTERVAL_MS, readText } from '../model/inputs';
import useReplay from '../model/useReplay';
import { BoardContext, catalog, OpenuiBoard } from './Boards';
import styles from './OpenuiView.module.css';

const engines = ['OpenUI', 'A2UI'] as const;
const number = new Intl.NumberFormat('ko-KR');

function formatTime(time: number | undefined) {
  return time === undefined ? '—' : `${number.format(time)}\u00a0ms`;
}

/** 두 렌더러에 같은 예시를 보내 표시 시간과 본문 동작을 비교한다. */
export default function OpenuiView() {
  const replay = useReplay(catalog);
  const playbackButton = useRef<HTMLButtonElement>(null);
  const { playing, stopped, results, inputs, received } = replay;
  const failed = engines.some(engine => results[engine].failed);
  const text = {
    OpenUI: readText(inputs.OpenUI, received),
    A2UI: readText(inputs.A2UI, received),
  };

  return (
    <div className={styles.lab}>
      <div className={styles.header}>
        <div>
          <h1 tabIndex={-1}>OpenUI와 A2UI 비교</h1>
          <p>
            같은 공지와 게시글을 {INTERVAL_MS}&nbsp;ms마다 {CHUNK_BYTES}
            &nbsp;B씩 모의 전송합니다.
          </p>
        </div>
        <div className={styles.controls}>
          <button
            ref={playbackButton}
            type="button"
            onClick={playing ? replay.stop : () => replay.restart(false)}
          >
            {playing ? '중단' : '다시 실행'}
          </button>
          <button
            type="button"
            disabled={playing}
            onClick={() => {
              playbackButton.current?.focus();
              replay.restart(true);
            }}
          >
            오류 재현
          </button>
        </div>
      </div>

      <table className={styles.metrics} aria-label="입력 크기와 표시 시간">
        <thead>
          <tr>
            <th scope="col">형식</th>
            <th scope="col">입력 크기</th>
            <th scope="col">첫 글 표시</th>
            <th scope="col">전체 표시</th>
          </tr>
        </thead>
        <tbody>
          {engines.map(engine => (
            <tr key={engine}>
              <th scope="row" translate="no">
                {engine}
              </th>
              <td>{number.format(inputs[engine].length)}&nbsp;B</td>
              <td>{formatTime(results[engine].first)}</td>
              <td>
                {results[engine].failed
                  ? '오류'
                  : formatTime(results[engine].complete)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {failed ? (
        <p role="alert" className={styles.error}>
          {replay.invalid
            ? '예시의 글 삭제 요청을 차단했습니다.'
            : '화면을 구성하는 입력을 확인할 수 없습니다.'}{' '}
          {playing
            ? '나머지 입력을 확인하고 있습니다.'
            : '다시 실행하면 정상 입력으로 비교합니다.'}
        </p>
      ) : (
        <p role="status" className={styles.status}>
          {stopped
            ? '전송을 중단했습니다. 다시 실행하면 처음부터 비교합니다.'
            : playing
              ? '예시 글을 전송하고 있습니다…'
              : '전송 완료. 양쪽에서 같은 제목을 눌러 본문을 비교해 보세요.'}
        </p>
      )}

      <div className={styles.columns}>
        {engines.map(engine => {
          const size = inputs[engine].length;
          const done = received >= size;
          const result = results[engine];
          return (
            <section
              key={engine}
              className={styles.panel}
              data-loading={playing}
              aria-labelledby={engine}
            >
              <div className={styles.caption}>
                <h2 id={engine} translate="no">
                  {engine}
                </h2>
                <span>
                  {number.format(Math.min(received, size))} /{' '}
                  {number.format(size)} B
                </span>
              </div>
              <progress
                aria-label={`${engine} 수신량`}
                value={Math.min(received, size)}
                max={size}
              />
              {result.failed ? (
                <p className={styles.error}>허용하지 않은 입력입니다.</p>
              ) : (
                <>
                  {result.first === undefined && (
                    <p className={styles.placeholder}>
                      {stopped
                        ? '표시된 글이 없습니다.'
                        : '첫 글을 기다리는 중…'}
                    </p>
                  )}
                  <BoardContext
                    key={replay.key}
                    value={{
                      engine,
                      done,
                      expanded: result.expanded,
                      fail: replay.fail,
                      onCommit: replay.onCommit,
                    }}
                  >
                    {engine === 'OpenUI' ? (
                      <OpenuiBoard
                        text={text.OpenUI}
                        onAction={replay.onAction}
                      />
                    ) : (
                      replay.surface && <A2uiSurface surface={replay.surface} />
                    )}
                  </BoardContext>
                </>
              )}
            </section>
          );
        })}
      </div>

      <details className={styles.details}>
        <summary>측정 방법과 입력 원문</summary>
        <p>
          모의 전송을 시작하고 첫 글이 DOM에 추가될 때와 세 글이 모두 추가될
          때까지의 시간을 잽니다. 전송 대기와 브라우저 처리 시간이 포함됩니다.
          실제 모델이나 네트워크는 사용하지 않습니다.
        </p>
        <p>
          입력 크기는 줄바꿈을 포함한 전체 원문의 UTF-8 바이트 수입니다.
          OpenUI는 누적된 문장을 파싱하고 A2UI는 한 줄의 JSON이 완성될 때마다
          처리합니다. 제목을 누르면 각 화면의 최근 이벤트도 볼 수 있습니다.
        </p>
        <div className={styles.columns}>
          {engines.map(engine => (
            <div key={engine}>
              {results[engine].action && (
                <>
                  <h2>{engine} 최근 이벤트</h2>
                  <pre>{JSON.stringify(results[engine].action, null, 2)}</pre>
                </>
              )}
              <h2>{engine} 원문</h2>
              <pre>{text[engine]}</pre>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
