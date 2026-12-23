'use client';

import { getQueryClient } from '@shared/api/tanstack-query/client';
import { QueryClientProvider } from '@tanstack/react-query';
import dynamic from 'next/dynamic';

const ReactQueryDevtools =
  process.env.NODE_ENV === 'development'
    ? dynamic(
        () =>
          import('@tanstack/react-query-devtools').then(
            module => module.ReactQueryDevtools
          ),
        { ssr: false }
      )
    : null;

/** 서버 상태와 개발용 조회 도구를 제공한다. */
export default function Provider({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={getQueryClient()}>
      {children}
      {ReactQueryDevtools && <ReactQueryDevtools initialIsOpen={false} />}
    </QueryClientProvider>
  );
}
