import { NoticeIdSchema, NoticePageSchema } from '@frontend-kit/core/notices';
import { useEffect, useState } from 'react';

import {
  loadNotice,
  loadNotices,
  type NoticeResult,
} from '../api/noticeService';

type Result<Data> = NoticeResult<Data> | { status: 'timeout' };
type State<Data> = Result<Data> | { status: 'invalid-link' | 'loading' };

/** 데이터가 없는 동안 안내할 상태다. */
export type NoticeStatus = Exclude<State<unknown>['status'], 'ready'>;

/** 경로가 바뀌거나 재시도할 때 이전 응답을 취소한다. */
export function useRequest<Key extends string | number, Data>(
  key: Key | undefined,
  load: (key: Key, signal: AbortSignal) => Promise<NoticeResult<Data>>
) {
  const [attempt, setAttempt] = useState(0);
  const [snapshot, setSnapshot] = useState<{
    key: Key;
    attempt: number;
    result: Result<Data>;
  }>();
  useEffect(() => {
    if (key === undefined) return;
    const controller = new AbortController();
    function finish(result: Result<Data>) {
      clearTimeout(timer);
      if (!controller.signal.aborted && key !== undefined)
        setSnapshot({ key, attempt, result });
    }
    const timer = setTimeout(() => {
      finish({ status: 'timeout' });
      controller.abort();
    }, 15000);
    void load(key, controller.signal).then(finish, () =>
      finish({ status: 'failed' })
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, attempt, load]);
  const state: State<Data> =
    key === undefined
      ? { status: 'invalid-link' }
      : snapshot?.key === key && snapshot.attempt === attempt
        ? snapshot.result
        : { status: 'loading' };
  return { state, refresh: () => setAttempt(value => value + 1) };
}

/** 누락된 페이지는 첫 장으로 열고 잘못된 주소는 요청 전에 차단한다. */
export function useNoticeList(value: string | string[] = '1') {
  const page =
    typeof value === 'string' && /^[1-9]\d*$/.test(value)
      ? NoticePageSchema.safeParse(Number(value)).data
      : undefined;
  return useRequest(page, loadNotices);
}

/** 상세 주소의 ID를 검증한 뒤 요청한다. */
export function useNotice(id: string | string[]) {
  return useRequest(NoticeIdSchema.safeParse(id).data, loadNotice);
}
