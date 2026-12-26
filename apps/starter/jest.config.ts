process.env.APP_API_URL = 'http://localhost:9090';

import { createRequire } from 'node:module';
import { dirname, relative, resolve, sep } from 'node:path';

import type { Config } from 'jest';
import nextJest from 'next/jest.js';

const createJestConfig = nextJest({
  dir: './',
});

const appRoot = process.cwd();
const appRequire = createRequire(resolve(appRoot, 'package.json'));
const uiSource = dirname(appRequire.resolve('@frontend-kit/ui'));
const rootDir = relative(appRoot, uiSource).startsWith(`..${sep}`)
  ? resolve(appRoot, '../..')
  : appRoot;
const coverageRoots = [resolve(appRoot, 'src'), uiSource];

const config: Config = {
  coverageProvider: 'v8',
  moduleNameMapper: {
    '^react(/.*)?$': dirname(appRequire.resolve('react/package.json')) + '$1',
    '^react-dom(/.*)?$':
      dirname(appRequire.resolve('react-dom/package.json')) + '$1',
  },
  rootDir,
  roots: coverageRoots,
  testEnvironment: 'jest-fixed-jsdom',
  setupFilesAfterEnv: [resolve(appRoot, 'jest.setup.ts')],
  testEnvironmentOptions: {
    customExportConditions: [''],
  },
  collectCoverage: true,
  collectCoverageFrom: coverageRoots.map(
    path =>
      `${relative(rootDir, path).split(sep).join('/')}/**/*.{js,jsx,ts,tsx}`
  ),
  coverageThreshold: {
    global: {
      branches: 60,
      functions: 60,
      lines: 60,
      statements: 60,
    },
  },
  coverageDirectory: resolve(appRoot, 'coverage'),
};

const extraTransformPkgs = [
  'rettime',
  'until-async',
  'msw',
  '@msw',
  '@mswjs',
  '@open-draft',
  // msw가 쓰는 cookie 2는 node_modules/msw 아래에 중첩 설치된다. 예외는 경로의 node_modules 구간마다 판정하므로 안쪽 패키지 이름도 둔다.
  'cookie',
];

const nextConfig = createJestConfig(config);

const jestConfig = async () => {
  const resolved = await nextConfig();
  if (resolved.transformIgnorePatterns) {
    const pkgList = extraTransformPkgs.join('|');
    resolved.transformIgnorePatterns = resolved.transformIgnorePatterns.map(
      (pattern: string) => {
        if (!pattern.includes('node_modules')) return pattern;
        return pattern.replaceAll('geist|', `${pkgList}|geist|`);
      }
    );
  }
  return resolved;
};

export default jestConfig;
