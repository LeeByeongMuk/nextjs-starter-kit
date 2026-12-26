import { updateLock } from './lock.mjs';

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
