import '@styles/globals.css';

import { Toaster } from '@frontend-kit/ui';
import Provider from '@shared/ui/provider';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

/** 새 서비스의 기본 메타데이터. */
export const metadata: Metadata = {
  title: '새 프로젝트',
  description: 'Next.js에서 시작하는 새 프로젝트',
};

/** 전역 스타일, 서버 상태와 접근 가능한 본문을 제공한다. */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <Provider>
          <a
            href="#main-content"
            className="fixed top-3 left-5 z-50 -translate-y-24 rounded bg-accent px-5 py-3 font-semibold text-inverse focus:translate-y-0"
          >
            본문으로 건너뛰기
          </a>
          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto min-h-svh w-full max-w-[760px] px-5 pt-16 pb-20 sm:px-8 sm:pt-24"
          >
            {children}
          </main>
        </Provider>
        <Toaster />
      </body>
    </html>
  );
}
