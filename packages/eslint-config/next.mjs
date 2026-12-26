import tanstackQuery from '@tanstack/eslint-plugin-query';
import nextVitals from 'eslint-config-next/core-web-vitals';

import base from './base.mjs';
import fsdConfig from './fsd.mjs';
import workspaceConfig from './workspace.mjs';

/** Next.js App Router 앱의 기존 Core Web Vitals 및 FSD 정책. */
export default function nextConfig(root) {
  return [
    ...nextVitals,
    ...tanstackQuery.configs['flat/recommended'],
    ...base,
    {
      settings: { next: { rootDir: root } },
    },
    fsdConfig(root),
    workspaceConfig(root, ['@frontend-kit/ui-native']),
  ];
}
