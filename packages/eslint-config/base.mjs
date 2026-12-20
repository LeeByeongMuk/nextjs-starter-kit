import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import unusedImports from 'eslint-plugin-unused-imports';
import globals from 'globals';
import tseslint from 'typescript-eslint';

import comments from './rules/comment-conventions.mjs';

/** 프레임워크에 관계없이 적용하는 언어·주석·정렬·포맷 규칙. */
const base = [
  {
    ignores: [
      '**/.next/**',
      '**/.build/**',
      '**/build/**',
      '**/out/**',
      '**/coverage/**',
      '**/.turbo/**',
      '**/.swc/**',
      '**/.agents/**',
      '**/.claude/**',
      '**/next-env.d.ts',
      '**/public/**',
      '**/.vscode/**',
      '**/.idea/**',
      '**/.yarn/**',
      '**/.pnp.*',
      'multi-agent-setup/**',
    ],
  },
  {
    languageOptions: {
      globals: globals.node,
    },
    plugins: {
      comments,
      'simple-import-sort': simpleImportSort,
      'unused-imports': unusedImports,
    },
    rules: {
      'no-alert': 'error',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error',
      'unused-imports/no-unused-imports': 'error',
      'unused-imports/no-unused-vars': [
        'error',
        {
          vars: 'all',
          varsIgnorePattern: '^_',
          args: 'after-used',
          argsIgnorePattern: '^_',
        },
      ],
      'no-unused-vars': 'off',
      'comments/comment-conventions': 'error',
      complexity: 'warn',
    },
  },
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    languageOptions: { parser: tseslint.parser },
    plugins: { '@typescript-eslint': tseslint.plugin },
    rules: {
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: ['interface', 'typeAlias', 'class', 'enum'],
          format: ['PascalCase'],
          custom: { regex: '^(I|T)[A-Z]', match: false },
        },
      ],
    },
  },
  {
    files: ['scripts/**', 'src/shared/api/mocks/server.ts', 'src/bin.mjs'],
    rules: { 'no-console': 'off' },
  },
  eslintPluginPrettierRecommended,
];

export default base;
