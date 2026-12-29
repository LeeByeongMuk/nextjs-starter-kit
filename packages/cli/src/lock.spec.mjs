import { updateLock, validateRecords } from './lock.mjs';

test('의존성 키 순서나 스크립트만 바뀌면 잠금 파일을 다시 계산하지 않는다', () => {
  const manifest = {
    dependencies: { react: '19.3.1', '@frontend-kit/ui': 'file:vendor/ui' },
    scripts: { build: 'next build --webpack' },
  };
  const original = Buffer.from(
    JSON.stringify({
      packages: {
        '': {
          dependencies: {
            '@frontend-kit/ui': 'file:vendor/ui',
            react: '19.3.1',
          },
        },
      },
    })
  );
  const files = new Map([['package-lock.json', original]]);
  updateLock({ template: 'next', manifest, files });
  expect(files.get('package-lock.json')).toBe(original);
});

const packageRecord = {
  version: '1.0.0',
  resolved: 'https://registry.npmjs.org/example/-/example-1.0.0.tgz',
  integrity: 'sha512-fixture',
};

test.each([
  ['dist/example', packageRecord],
  ['node_modules/../example', packageRecord],
  ['node_modules//example', packageRecord],
  ['node_modules/./example', packageRecord],
  ['node_modules/dir\\\\example', packageRecord],
  ['node_modules/example', { ...packageRecord, link: true }],
  ['node_modules/example', { ...packageRecord, resolved: 'file:example' }],
  [
    'node_modules/example',
    {
      ...packageRecord,
      resolved: 'https://registry.npmjs.org.invalid/example.tgz',
    },
  ],
  ['node_modules/example', { ...packageRecord, integrity: undefined }],
  ['node_modules/example', { inBundle: true }],
])('허용하지 않은 선택 의존성을 거부한다 (%s)', (path, item) => {
  expect(() => validateRecords({ [path]: item })).toThrow('경로와 출처');
});

test('무결성이 있는 상위 패키지에 실제로 포함된 하위 항목만 받는다', () => {
  const bundled = {
    'node_modules/parent': {
      ...packageRecord,
      bundleDependencies: ['example'],
    },
    'node_modules/parent/node_modules/example': {
      inBundle: true,
      version: '1.0.0',
    },
  };
  expect(() => validateRecords(bundled)).not.toThrow();
  bundled['node_modules/parent'].bundleDependencies = ['other'];
  expect(() => validateRecords(bundled)).toThrow('경로와 출처');
});
