const config = {
  testEnvironment: 'node',
  transform: {},
  testMatch: ['<rootDir>/**/*.spec.mjs'],
  coverageProvider: 'v8',
  collectCoverage: true,
  collectCoverageFrom: [
    'base.mjs',
    'react.mjs',
    'native.mjs',
    'next.mjs',
    'fsd.mjs',
    'workspace.mjs',
    'rules/**/*.mjs',
  ],
  coverageThreshold: {
    global: { branches: 60, functions: 60, lines: 60, statements: 60 },
  },
};

export default config;
