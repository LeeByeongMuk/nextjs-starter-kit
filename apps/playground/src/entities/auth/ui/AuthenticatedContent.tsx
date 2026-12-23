'use client';

import { Spinner } from '@frontend-kit/ui';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Fragment, type ReactNode } from 'react';

import { useSessionUserId } from '../model/useSessionUserId';

/** 로그인한 계정이 바뀌면 이전 계정의 편집 폼도 함께 해제한다. */
export default function AuthenticatedContent({
  children,
}: {
  children: ReactNode;
}) {
  const userId = useSessionUserId();
  const pathname = usePathname();

  if (userId === undefined) return <Spinner />;
  if (userId === null)
    return (
      <section>
        <h1 className="text-3xl font-bold">로그인이 필요합니다.</h1>
        <Link
          href={`/signin?callbackUrl=${encodeURIComponent(pathname)}`}
          className="mt-6 inline-flex min-h-11 items-center text-accent underline"
        >
          로그인
        </Link>
      </section>
    );
  return <Fragment key={userId}>{children}</Fragment>;
}
