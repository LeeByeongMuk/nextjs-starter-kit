'use client';

import { Button } from '@frontend-kit/ui';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

/** 현재 공지와 페이지 번호를 유지한 채 서버에서 다시 조회한다. */
export default function RetryNotice() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      disabled={pending}
      aria-busy={pending}
      onClick={() => startTransition(() => router.refresh())}
    >
      {pending ? '불러오는 중…' : '다시 시도'}
    </Button>
  );
}
