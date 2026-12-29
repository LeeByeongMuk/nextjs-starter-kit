import type { ReactCatalogComponent } from '@a2ui/react';
import {
  type Catalog,
  MessageProcessor,
  type SurfaceModel,
} from '@a2ui/web_core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  CHUNK_BYTES,
  createInputs,
  type Engine,
  INTERVAL_MS,
  posts,
  readAction,
  readMessage,
  readText,
} from './inputs';

interface Result {
  shown: number[];
  first?: number;
  complete?: number;
  expanded?: number;
  action?: ReturnType<typeof readAction>;
  failed?: boolean;
}

const emptyResults: Record<Engine, Result> = {
  OpenUI: { shown: [] },
  A2UI: { shown: [] },
};

/** 한 타이머에서 두 스트림을 보내고 실제 글이 DOM에 붙은 시각을 기록한다. */
export default function useReplay(catalog: Catalog<ReactCatalogComponent>) {
  const [run, setRun] = useState({ key: 0, invalid: false });
  const inputs = useMemo(() => createInputs(run.invalid), [run.invalid]);
  const [received, setReceived] = useState(0);
  const [stopped, setStopped] = useState(false);
  const [surface, setSurface] = useState<SurfaceModel<ReactCatalogComponent>>();
  const [results, setResults] = useState(emptyResults);
  const timer = useRef<number>(undefined);
  const started = useRef(0);
  const total = Math.max(inputs.OpenUI.length, inputs.A2UI.length);
  const rejected = results.OpenUI.failed && results.A2UI.failed;
  const playing = !stopped && !rejected && received < total;

  useEffect(() => {
    if (rejected) window.clearInterval(timer.current);
  }, [rejected]);

  const fail = useCallback((engine: Engine) => {
    setResults(previous => ({
      ...previous,
      [engine]: { ...previous[engine], failed: true, complete: undefined },
    }));
  }, []);

  const onAction = useCallback(
    (engine: Engine, event: unknown) => {
      const action = readAction(engine, event);
      if (!action) {
        fail(engine);
        return;
      }
      const { id } = 'params' in action ? action.params : action.context;
      setResults(previous => {
        const result = previous[engine];
        if (result.failed || result.complete === undefined) return previous;
        return {
          ...previous,
          [engine]: {
            ...result,
            action,
            expanded: result.expanded === id ? undefined : id,
          },
        };
      });
    },
    [fail]
  );

  const onCommit = useCallback((engine: Engine, id: number) => {
    const elapsed = Math.round(performance.now() - started.current);
    setResults(previous => {
      const result = previous[engine];
      if (result.failed || result.shown.includes(id)) return previous;
      const shown = [...result.shown, id];
      return {
        ...previous,
        [engine]: {
          ...result,
          shown,
          first: result.first ?? elapsed,
          complete: shown.length === posts.length ? elapsed : undefined,
        },
      };
    });
  }, []);

  useEffect(() => {
    let sent = 0;
    let nextMessage = 0;
    let failed = false;
    const reject = () => {
      failed = true;
      fail('A2UI');
    };
    const processor = new MessageProcessor(
      [catalog],
      event => onAction('A2UI', event),
      { version: '1.0', reportErrorsOnly: true, errorHandler: reject }
    );

    started.current = performance.now();
    const interval = window.setInterval(() => {
      sent += CHUNK_BYTES;
      setReceived(sent);
      if (sent >= total) window.clearInterval(interval);
      if (failed || sent - CHUNK_BYTES >= inputs.A2UI.length) return;

      const lines = readText(inputs.A2UI, sent).split('\n');
      if (sent < inputs.A2UI.length) lines.pop();
      try {
        while (nextMessage < lines.length && !failed) {
          processor.processMessages(
            readMessage(lines[nextMessage], nextMessage)
          );
          nextMessage += 1;
        }
        setSurface(processor.model.surfacesMap.get('board'));
      } catch {
        reject();
      }
    }, INTERVAL_MS);
    timer.current = interval;
    return () => {
      window.clearInterval(interval);
      processor.dispose();
    };
  }, [catalog, fail, inputs, onAction, run.key, total]);

  function restart(invalid: boolean) {
    setRun(previous => ({ key: previous.key + 1, invalid }));
    setReceived(0);
    setResults(emptyResults);
    setStopped(false);
    setSurface(undefined);
  }

  function stop() {
    window.clearInterval(timer.current);
    setStopped(true);
  }

  return {
    key: run.key,
    invalid: run.invalid,
    inputs,
    received,
    playing,
    stopped,
    surface,
    results,
    restart,
    stop,
    fail,
    onAction,
    onCommit,
  };
}
