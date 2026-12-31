import { createRequire } from 'node:module';
import { dirname, relative, resolve, sep } from 'node:path';

const appRoot = import.meta.dirname;
const require = createRequire(import.meta.url);
const preset = require('jest-expo/jest-preset');
const uiSource = dirname(require.resolve('@frontend-kit/ui-native'));
const rootDir = relative(appRoot, uiSource).startsWith(`..${sep}`)
  ? resolve(appRoot, '../..')
  : appRoot;
const sources = [resolve(appRoot, 'src'), uiSource];

export default {
  ...preset,
  rootDir,
  roots: [...sources, resolve(appRoot, 'tests')],
  passWithNoTests: false,
  moduleNameMapper: Object.fromEntries(
    Object.entries(preset.moduleNameMapper).map(([key, value]) => [
      key,
      value.replace('<rootDir>', appRoot),
    ])
  ),
  setupFilesAfterEnv: [resolve(appRoot, 'jest.setup.ts')],
  collectCoverage: true,
  coverageProvider: 'v8',
  coverageDirectory: resolve(appRoot, 'coverage'),
  collectCoverageFrom: sources.map(
    path => `${relative(rootDir, path).split(sep).join('/')}/**/*.{ts,tsx}`
  ),
  coverageThreshold: {
    global: { branches: 60, functions: 60, lines: 60, statements: 60 },
  },
};
