import { createRequire } from 'node:module';
import { dirname, relative, resolve, sep } from 'node:path';

import { pathsToModuleNameMapper } from 'ts-jest';

const appRoot = import.meta.dirname;
const require = createRequire(import.meta.url);
const uiSource = dirname(require.resolve('@frontend-kit/ui'));
const rootDir = relative(appRoot, uiSource).startsWith(`..${sep}`)
  ? resolve(appRoot, '../..')
  : appRoot;
const roots = [resolve(appRoot, 'src'), uiSource];
const { compilerOptions } = require('./tsconfig.json');

export default {
  rootDir,
  roots,
  globals: {
    __ADMIN_API__: false,
    __ADMIN_PACKAGE_NAME__: require('./package.json').name,
  },
  testEnvironment: 'jest-fixed-jsdom',
  setupFilesAfterEnv: [resolve(appRoot, 'jest.setup.ts')],
  extensionsToTreatAsEsm: ['.ts', '.tsx'],
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      { useESM: true, tsconfig: resolve(appRoot, 'tsconfig.json') },
    ],
  },
  moduleNameMapper: {
    ...pathsToModuleNameMapper(compilerOptions.paths, {
      prefix: appRoot + '/',
    }),
    '^react(/.*)?$': dirname(require.resolve('react/package.json')) + '$1',
    '^react-dom(/.*)?$':
      dirname(require.resolve('react-dom/package.json')) + '$1',
  },
  collectCoverage: true,
  coverageProvider: 'v8',
  coverageDirectory: resolve(appRoot, 'coverage'),
  collectCoverageFrom: roots.map(
    path => `${relative(rootDir, path).split(sep).join('/')}/**/*.{ts,tsx}`
  ),
  coverageThreshold: {
    global: { branches: 60, functions: 60, lines: 60, statements: 60 },
  },
};
