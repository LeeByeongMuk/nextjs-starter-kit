import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactPlugin from 'eslint-plugin-react';
import hooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

import base from './base.mjs';
import workspaceConfig from './workspace.mjs';

/** 웹 React 패키지에서 사용할 수 있는 컴포넌트와 접근성 규칙. */
export default function reactConfig(root) {
  return [
    {
      files: ['**/*.{js,jsx,mjs,ts,tsx,mts,cts}'],
      plugins: {
        react: reactPlugin,
        'react-hooks': hooks,
        'jsx-a11y': jsxA11y,
      },
      languageOptions: {
        globals: globals.browser,
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
      settings: { react: { version: 'detect' } },
      rules: {
        ...reactPlugin.configs.recommended.rules,
        ...reactPlugin.configs['jsx-runtime'].rules,
        ...hooks.configs.recommended.rules,
        'react/prop-types': 'off',
        'jsx-a11y/alt-text': 'warn',
        'jsx-a11y/aria-props': 'warn',
        'jsx-a11y/aria-proptypes': 'warn',
        'jsx-a11y/aria-unsupported-elements': 'warn',
        'jsx-a11y/role-has-required-aria-props': 'warn',
        'jsx-a11y/role-supports-aria-props': 'warn',
      },
    },
    ...base,
    workspaceConfig(root, ['@frontend-kit/ui-native']),
  ];
}
