'use client';

import { useSession } from 'next-auth/react';

/** 확인 중인 세션은 undefined, 비로그인은 null, 로그인한 계정은 회원 식별자로 구분한다. */
export function useSessionUserId() {
  const { data, status } = useSession();
  return status === 'unauthenticated' ? null : data?.user.id;
}
