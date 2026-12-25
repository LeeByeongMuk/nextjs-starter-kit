import { hasPageSize, pageCount } from '@shared/config/pagination';
import { useEffect, useEffectEvent, useMemo, useState } from 'react';

import type { DataListProps, ListPage } from './types';

interface ListRequest {
  search: string;
  page: number;
  more: boolean;
  refreshKey?: number;
}

interface ListResult<T> {
  request: ListRequest;
  data?: ListPage<T>;
  failed: boolean;
}

function checkPage<T extends { id: string }>(
  incoming: ListPage<T>,
  expected: number,
  total: number | undefined,
  seen: Set<string>
) {
  if (
    !incoming.revision ||
    incoming.page !== expected ||
    (total !== undefined && incoming.total !== total) ||
    !hasPageSize(incoming.total, incoming.page, incoming.items.length)
  )
    throw new Error('잘못된 페이지입니다.');
  for (const { id } of incoming.items) {
    if (seen.has(id)) throw new Error('중복된 항목입니다.');
    seen.add(id);
  }
}

function previousRows<T>(
  result: ListResult<T> | undefined,
  request: ListRequest
) {
  if (
    request.more &&
    result?.request.more &&
    result.request.search === request.search &&
    result.request.refreshKey === request.refreshKey &&
    result.data &&
    result.data.page < request.page
  )
    return result.data;
}

export default function useServerRows<T extends { id: string }>({
  search,
  page,
  more,
  refreshKey,
  loadPage,
  onRowsReady,
}: ListRequest & Pick<DataListProps<T>, 'loadPage' | 'onRowsReady'>) {
  const [result, setResult] = useState<ListResult<T>>();
  const [attempt, setAttempt] = useState(0);
  const enabled = Boolean(loadPage);
  const request = useMemo(
    () => ({ search, page, more, refreshKey, attempt, enabled }),
    [search, page, more, refreshKey, attempt, enabled]
  );
  const current = result?.request === request ? result : undefined;
  const previous = previousRows(result, request);

  const load = useEffectEvent(
    async (signal: AbortSignal): Promise<ListResult<T> | undefined> => {
      if (!loadPage) return;
      // StrictMode에서 바로 정리되는 첫 효과는 요청을 시작하지 않는다.
      await Promise.resolve();
      let data = previous;
      const seen = new Set(data?.items.map(item => item.id));
      let restarted = false;
      try {
        while (!signal.aborted) {
          const next = more ? (data?.page ?? 0) + 1 : page;
          const params = new URLSearchParams(search);
          params.set('page', String(next));
          const incoming = await loadPage(params, signal);
          if (signal.aborted) return;

          // 변경 도중에는 한 번만 처음부터 읽고, 계속 바뀌면 사용자가 재시도한다.
          if (data && incoming.revision !== data.revision) {
            data = undefined;
            seen.clear();
            if (restarted) throw new Error('목록이 다시 바뀌었습니다.');
            restarted = true;
            continue;
          }
          const expected = more
            ? next
            : Math.min(next, pageCount(incoming.total));
          checkPage(incoming, expected, data?.total, seen);
          data = data
            ? { ...incoming, items: data.items.concat(incoming.items) }
            : incoming;
          if (!more || data.page >= Math.min(page, pageCount(data.total))) {
            return { request, data, failed: false };
          }
        }
      } catch {
        return { request, data, failed: true };
      }
    }
  );

  useEffect(() => {
    if (!request.enabled) return;
    const controller = new AbortController();
    void load(controller.signal).then(response => {
      if (response && !controller.signal.aborted) setResult(response);
    });
    return () => controller.abort();
  }, [request]);

  const ready = useEffectEvent(() => onRowsReady?.());
  useEffect(() => {
    if (current && !current.failed) ready();
  }, [current]);

  if (!enabled) return;
  const data = current ? current.data : previous;
  return {
    rows: data?.items ?? [],
    count: data?.total ?? 0,
    pages: pageCount(data?.total ?? 0),
    page: data?.page ?? 1,
    loading: !current,
    failed: current?.failed,
    retry: () => setAttempt(value => value + 1),
  };
}
