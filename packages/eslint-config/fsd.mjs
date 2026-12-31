import { resolve } from 'node:path';

import boundaries from 'eslint-plugin-boundaries';

import fsd from './rules/fsd-relative-imports.mjs';

/** 소비 앱의 소스와 tsconfig를 기준으로 FSD 경계를 판정한다. */
export default function fsdConfig(root) {
  return {
    files: ['src/**/*.{js,jsx,mjs,ts,tsx,mts,cts}'],
    plugins: { boundaries, fsd },
    settings: {
      'fsd/source-root': resolve(root, 'src'),
      'boundaries/root-path': root,
      'boundaries/flag-as-external': {
        customSourcePatterns: [
          '@frontend-kit/core',
          '@frontend-kit/core/board',
          '@frontend-kit/core/notices',
          '@frontend-kit/tokens',
          '@frontend-kit/tokens/styles.css',
          '@frontend-kit/ui',
          '@frontend-kit/ui/styles.css',
          '@frontend-kit/ui-native',
        ],
      },
      'boundaries/elements': [
        { type: 'app', pattern: 'src/app/**' },
        { type: 'views', pattern: 'src/views/*' },
        { type: 'widgets', pattern: 'src/widgets/*' },
        { type: 'features', pattern: 'src/features/*' },
        { type: 'entities', pattern: 'src/entities/*' },
        { type: 'shared', pattern: 'src/shared/**' },
        { type: 'styles', pattern: 'src/styles/**' },
      ],
      // 단일 파일은 v7에서 file descriptor로 분류 (proxy는 app 레이어 취급)
      'boundaries/files': [{ pattern: 'src/proxy.ts', category: 'app-file' }],
      'import/resolver': {
        typescript: { project: resolve(root, 'tsconfig.json') },
        node: true,
      },
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'allow',
          policies: [
            // 레이어 방향: 상→하 단방향만 허용
            {
              from: { element: { type: 'shared' } },
              disallow: {
                to: {
                  element: {
                    type: ['app', 'views', 'widgets', 'features', 'entities'],
                  },
                },
              },
            },
            {
              from: { element: { type: 'entities' } },
              disallow: {
                to: {
                  element: {
                    type: ['app', 'views', 'widgets', 'features', 'entities'],
                  },
                },
              },
            },
            // 같은 레이어 형제 슬라이스 import 금지 포함 (features→features, views→views)
            {
              from: { element: { type: 'features' } },
              disallow: {
                to: {
                  element: { type: ['app', 'views', 'widgets', 'features'] },
                },
              },
            },
            {
              from: { element: { type: 'widgets' } },
              disallow: {
                to: { element: { type: ['app', 'views', 'widgets'] } },
              },
            },
            {
              from: { element: { type: 'views' } },
              disallow: { to: { element: { type: ['app', 'views'] } } },
            },
            // Public API: 슬라이스 레이어는 index.{ts,tsx}로만 진입 (deep import 금지)
            {
              from: { element: { type: '*' } },
              disallow: {
                to: {
                  element: {
                    type: ['views', 'widgets', 'features', 'entities'],
                    fileInternalPath: '!index.{ts,tsx}',
                  },
                },
              },
            },
            // proxy(app-file)에도 동일한 Public API 규칙 적용
            {
              from: { file: { categories: 'app-file' } },
              disallow: {
                to: {
                  element: {
                    type: ['views', 'widgets', 'features', 'entities'],
                    fileInternalPath: '!index.{ts,tsx}',
                  },
                },
              },
            },
          ],
        },
      ],
      'boundaries/no-unknown-dependencies': 'error',
      'boundaries/no-unknown-files': 'error',
      // 슬라이스 내부는 상대 경로, 경계 밖은 alias
      'fsd/relative-imports': 'error',
    },
  };
}
