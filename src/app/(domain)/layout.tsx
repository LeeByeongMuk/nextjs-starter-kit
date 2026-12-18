import '@styles/globals.css';

import { SITE_DESCRIPTION, SITE_NAME } from '@shared/config/site';
import Layout from '@shared/ui/layout';
import Provider from '@shared/ui/provider';
import Toaster from '@shared/ui/toast/Toaster';
import type { Metadata } from 'next';
import React from 'react';

/** 앱의 기본 제목과 설명이다. */
export const metadata: Metadata = {
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
};

/** 전역 스타일과 공급자를 연결한다. */
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body>
        <Provider>
          <Layout>{children}</Layout>
        </Provider>
        <Toaster />
      </body>
    </html>
  );
}
