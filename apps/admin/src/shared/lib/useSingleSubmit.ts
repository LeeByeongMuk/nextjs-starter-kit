import { type FormEvent, useRef } from 'react';

/** 중복 제출의 검증이 먼저 끝나면서 진행 중인 폼의 isSubmitting이 풀리는 것을 막는다. */
export function useSingleSubmit(
  submit: (event: FormEvent<HTMLFormElement>) => Promise<void>
) {
  const pending = useRef(false);
  return async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    try {
      await submit(event);
    } finally {
      pending.current = false;
    }
  };
}
