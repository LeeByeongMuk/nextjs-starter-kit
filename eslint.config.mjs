import { resolve } from 'node:path';

import base from '@frontend-kit/eslint-config/base';
import fsdConfig from '@frontend-kit/eslint-config/fsd';
import nextConfig from '@frontend-kit/eslint-config/next';
import reactConfig from '@frontend-kit/eslint-config/react';
import workspaceConfig from '@frontend-kit/eslint-config/workspace';
import { defineConfig } from 'eslint/config';

const root = import.meta.dirname;
const adminRoot = resolve(root, 'apps/admin');
const appConfig = name => nextConfig(resolve(root, 'apps', name));

export default defineConfig([
  ...base,
  workspaceConfig(root),
  {
    basePath: 'apps/admin',
    extends: [...reactConfig(adminRoot), fsdConfig(adminRoot)],
  },
  { basePath: 'apps/playground', extends: appConfig('playground') },
  { basePath: 'apps/starter', extends: appConfig('starter') },
  {
    basePath: 'packages/ui',
    extends: reactConfig(resolve(root, 'packages/ui')),
  },
]);
