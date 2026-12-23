'use client';

import { Button } from '@frontend-kit/ui';

/** 조회나 렌더 오류를 사용자에게 알리고 다시 시도할 수 있게 한다. */
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section role="alert" className="space-y-5">
      <h1 className="text-3xl font-semibold text-balance">
        화면을 불러오지 못했습니다.
      </h1>
      <p className="text-muted">잠시 후 다시 시도해 주세요.</p>
      <Button onClick={reset}>다시 시도</Button>
    </section>
  );
}
