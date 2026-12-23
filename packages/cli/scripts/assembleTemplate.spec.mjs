import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { assembleTemplate } from './assembleTemplate.mjs';

let template;
const readJson = path =>
  JSON.parse(Buffer.from(template.files[path], 'base64').toString('utf8'));

beforeAll(() => {
  template = assembleTemplate();
});

test('템플릿에 필요한 소스·테스트·공개 UI·공통 규칙을 포함한다', () => {
  const paths = Object.keys(template.files);
  const guide = Buffer.from(template.files['AGENTS.md'], 'base64').toString();
  expect(guide).toContain('.agents/rules/');
  expect(guide).toContain('<!-- BEGIN:nextjs-agent-rules -->');
  expect(guide).toContain('<!-- BEGIN:nextjs-agent-upgrade -->');
  expect(paths).toEqual(
    expect.arrayContaining([
      'src/app/page.tsx',
      'src/app/Page.spec.tsx',
      'vendor/ui/src/index.ts',
      'vendor/eslint-config/fsd.mjs',
      'vendor/typescript-config/next.json',
      '.agents/rules/architecture/fsd-architecture.md',
      '.agents/skills/fsd-refactor/SKILL.md',
      '.gitignore',
      '.nvmrc',
    ])
  );
  expect(
    paths.some(path =>
      /(^|\/)(?:\.env[^/]*|credentials\.json|node_modules|build|\.git|auth\.md|migration-history\.md)(\/|$)/.test(
        path
      )
    )
  ).toBe(false);
});

test('앱과 공유 패키지에 추가한 파일을 템플릿에서 빠뜨리지 않는다', () => {
  const sources = [
    ['apps/starter/', ''],
    ['packages/ui/', 'vendor/ui/'],
    ['packages/eslint-config/', 'vendor/eslint-config/'],
    ['packages/typescript-config/', 'vendor/typescript-config/'],
  ];
  const omitted = sources.flatMap(([from, to]) =>
    execFileSync('git', ['ls-files', '-z', '--full-name', `:/${from}`], {
      encoding: 'utf8',
    })
      .split('\0')
      .filter(file => file && !(to + file.slice(from.length) in template.files))
  );

  // 새 파일이 여기에 나타나면 assembleTemplate.mjs의 목록에 넣는다. 키트에서만 쓰는 파일이면 아래에 적는다.
  expect(omitted).toEqual([
    'packages/ui/eslint.config.mjs',
    'packages/ui/tsconfig.json',
    'packages/eslint-config/boundaries.spec.mjs',
    'packages/eslint-config/eslint.config.mjs',
    'packages/eslint-config/jest.config.mjs',
  ]);
});

test('잠금 파일은 허용된 로컬 패키지만 연결하고 외부 의존성을 고정한다', () => {
  const manifest = readJson('package.json');
  const lock = readJson('package-lock.json');
  expect(manifest.workspaces).toBeUndefined();
  expect(lock.packages['node_modules/ws'].version).toBe(manifest.overrides.ws);
  expect(lock.packages[''].dependencies).toEqual(manifest.dependencies);
  expect(lock.packages[''].devDependencies).toEqual(manifest.devDependencies);
  expect(lock.packages['node_modules/@frontend-kit/ui']).toEqual({
    resolved: 'vendor/ui',
    link: true,
  });
  expect(manifest.dependencies['@frontend-kit/ui']).toBe('file:vendor/ui');
  const eslintManifest = readJson('vendor/eslint-config/package.json');
  expect(eslintManifest.dependencies).toHaveProperty(
    'eslint-plugin-boundaries'
  );
  expect(eslintManifest.dependencies).not.toHaveProperty('jest');
  expect(eslintManifest.dependencies).not.toHaveProperty('eslint');
  expect(eslintManifest.devDependencies).toBeUndefined();
  expect(
    Object.keys(lock.packages).some(path =>
      /(?:next-auth|@toast-ui|dompurify|@msw\/serve|node_modules\/turbo$|^apps\/|^packages\/|^\.\.\/)/.test(
        path
      )
    )
  ).toBe(false);
});

test('템플릿 원본 경로의 심볼릭 링크를 따라가지 않는다', () => {
  const root = mkdtempSync(join(tmpdir(), 'frontend-kit-source-test-'));
  try {
    mkdirSync(join(root, 'apps/starter'), { recursive: true });
    writeFileSync(join(root, 'external.mjs'), 'placeholder');
    symlinkSync(
      join(root, 'external.mjs'),
      join(root, 'apps/starter/eslint.config.mjs')
    );
    expect(() => assembleTemplate(root)).toThrow('템플릿 원본에 symlink');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('공통 에이전트 규칙의 키트 전용 구간과 깨진 링크를 제외한다', () => {
  for (const [path, value] of Object.entries(template.files)) {
    if (!path.startsWith('.agents/') || !path.endsWith('.md')) continue;
    const content = Buffer.from(value, 'base64').toString('utf8');
    expect(content).not.toMatch(
      /<!-- kit-only:|next-auth|@toast-ui|dompurify|apps\/(?:starter|playground)|migration-history\.md|\(.*auth\.md\)/i
    );
  }
});
