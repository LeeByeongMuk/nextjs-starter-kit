import reactPlugin from 'eslint-plugin-react';
import hooks from 'eslint-plugin-react-hooks';

import base from './base.mjs';
import workspaceConfig from './workspace.mjs';

/** React Native 앱과 UI 패키지에 공통으로 적용하는 컴포넌트와 훅 규칙. */
export default function nativeConfig(root) {
  return [
    { ignores: ['**/.expo/**', '**/expo-env.d.ts'] },
    {
      files: ['**/*.{js,jsx,mjs,ts,tsx,mts,cts}'],
      plugins: { react: reactPlugin, 'react-hooks': hooks },
      languageOptions: {
        globals: { __DEV__: 'readonly' },
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
      settings: { react: { version: 'detect' } },
      rules: {
        ...reactPlugin.configs.recommended.rules,
        ...reactPlugin.configs['jsx-runtime'].rules,
        ...hooks.configs.recommended.rules,
        'react/prop-types': 'off',
      },
    },
    ...base,
    workspaceConfig(root, [
      '@frontend-kit/ui',
      '@frontend-kit/tokens/styles.css',
      'react-dom',
    ]),
  ];
}
