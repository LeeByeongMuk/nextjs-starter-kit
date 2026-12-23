import { useEffect, useRef } from 'react';

/** 변경 요청의 결과는 목록에 반영하되 떠난 화면의 알림과 이동은 취소한다. */
export function useRequest() {
  const pending = useRef<symbol | null>(null);
  useEffect(
    () => () => {
      pending.current = null;
    },
    []
  );

  return async function run<Result>(
    request: () => Promise<Result>,
    onSuccess: (value: Result) => void,
    onError: (error: unknown) => void
  ) {
    if (pending.current) return;
    const id = Symbol();
    pending.current = id;
    let result;
    try {
      result = await request();
    } catch (error) {
      if (pending.current === id) {
        pending.current = null;
        onError(error);
      }
      return;
    }
    if (pending.current === id) {
      pending.current = null;
      onSuccess(result);
    }
  };
}
