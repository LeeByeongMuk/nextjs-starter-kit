import { spawnSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createProject, parseCreateArgs, runCreate } from './createProject.mjs';

const encode = value => Buffer.from(value).toString('base64');
const snapshot = (extra = {}) => ({
  format: 1,
  files: {
    'package.json': encode(
      JSON.stringify({ name: 'template', version: '1.0.0' })
    ),
    'package-lock.json': encode(
      JSON.stringify({
        name: 'template',
        packages: { '': { name: 'template', version: '1.0.0' } },
      })
    ),
    'src/app/page.tsx': encode(
      'export default function Page() { return null; }'
    ),
    ...extra,
  },
});

let directory;
const args = (name, template = 'next') => [
  'create',
  join(directory, name),
  '--template',
  template,
];

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'frontend-kit-create-test-'));
});
afterEach(() => rmSync(directory, { recursive: true, force: true }));

test('독립 파일과 npm 메타데이터를 생성한다', () => {
  const project = parseCreateArgs(args('my-service'));
  createProject(project, snapshot());
  const manifest = JSON.parse(
    readFileSync(join(project.target, 'package.json'), 'utf8')
  );
  const lock = JSON.parse(
    readFileSync(join(project.target, 'package-lock.json'), 'utf8')
  );
  expect(manifest.name).toBe('my-service');
  expect(lock.name).toBe(manifest.name);
  expect(lock.packages[''].name).toBe(manifest.name);
  expect(
    readFileSync(join(project.target, 'src/app/page.tsx'), 'utf8')
  ).toContain('function Page');
});

test('모바일 앱 이름과 slug만 바꾸고 스킴과 이미지 바이트를 보존한다', () => {
  const project = parseCreateArgs(args('my.app-1', 'mobile'));
  const icon = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 255]);
  const settings = {
    scheme: 'frontendkit',
    platforms: ['ios', 'android'],
    plugins: [['sample', { name: 'option', slug: 'plugin' }]],
  };
  createProject(
    project,
    snapshot({
      'app.json': encode(
        JSON.stringify({
          expo: { name: 'demo', slug: 'demo', ...settings },
        })
      ),
      'src/shared/assets/icon.png': encode(icon),
    })
  );
  const source = readFileSync(join(project.target, 'app.json'), 'utf8');
  expect(JSON.parse(source)).toEqual({
    expo: { name: 'my.app-1', slug: 'my-app-1', ...settings },
  });
  expect(source).toContain('["ios","android"]');
  expect(
    readFileSync(join(project.target, 'src/shared/assets/icon.png'))
  ).toEqual(icon);
});

test.each([
  {},
  { name: 1, slug: 'demo' },
  { name: 'demo', slug: { slug: 'demo' } },
])('불완전한 Expo 설정은 생성 전에 거부한다 (%j)', expo => {
  const project = parseCreateArgs(args('demo', 'mobile'));
  expect(() =>
    createProject(
      project,
      snapshot({ 'app.json': encode(JSON.stringify({ expo })) })
    )
  ).toThrow('Expo 프로젝트 설정');
  expect(existsSync(project.target)).toBe(false);
});

test('Expo의 이름보다 앞선 플러그인 옵션과 JSON 서식을 유지한다', () => {
  const project = parseCreateArgs(args('my.app', 'mobile'));
  const options = JSON.stringify({ name: '"]}{', slug: 'plugin' });
  const source = `{
  "other": { "name": "other", "slug": "other" },
  "expo": {
    "plugins": [["sample", ${options}]],
    "slug" : "original-slug",
    "name":  "original-name"
  }
}
`;
  createProject(project, snapshot({ 'app.json': encode(source) }));
  expect(readFileSync(join(project.target, 'app.json'), 'utf8')).toBe(
    source.replace('original-slug', 'my-app').replace('original-name', 'my.app')
  );
});

test.each([
  'Uppercase',
  'space name',
  'node_modules',
  'favicon.ico',
  '-name',
  '.hidden',
  'a'.repeat(215),
])('유효하지 않은 이름을 거부한다: %s', name => {
  expect(() => parseCreateArgs(args(name))).toThrow('프로젝트 이름');
  expect(existsSync(join(directory, name))).toBe(false);
});

test.each(['next', 'admin', 'mobile'])(
  '선택한 %s 템플릿으로 생성한다',
  async template => {
    const stdout = import.meta.jest
      .spyOn(process.stdout, 'write')
      .mockImplementation(() => true);
    const load = import.meta.jest.fn(() => snapshot());
    try {
      await runCreate(args('service', template), load);
      expect(load).toHaveBeenCalledWith(template);
      expect(existsSync(join(directory, 'service/package.json'))).toBe(true);
    } finally {
      stdout.mockRestore();
    }
  }
);

test('지원하지 않는 템플릿과 명령 형식을 거부한다', () => {
  expect(() => parseCreateArgs(args('service', 'vite'))).toThrow(
    '지원하지 않는 템플릿'
  );
  expect(() => parseCreateArgs(args('service', 'constructor'))).toThrow(
    '지원하지 않는 템플릿'
  );
  expect(() => parseCreateArgs(['create', 'service'])).toThrow('사용법');
});

test.each(['next', 'admin', 'mobile'])(
  '%s 생성 시 파일, 디렉터리 및 심볼릭 링크 충돌에서 기존 내용을 보존한다',
  template => {
    writeFileSync(join(directory, 'file'), 'original');
    mkdirSync(join(directory, 'folder'));
    symlinkSync(join(directory, 'missing'), join(directory, 'link'));
    for (const name of ['file', 'folder', 'link'])
      expect(() => parseCreateArgs(args(name, template))).toThrow(
        '이미 사용 중인 경로'
      );
    expect(readFileSync(join(directory, 'file'), 'utf8')).toBe('original');
    expect(lstatSync(join(directory, 'link')).isSymbolicLink()).toBe(true);
  }
);

test.each(['folder', 'symlink'])(
  '확인 중 상위 폴더가 교체되면 새 대상에 쓰지 않는다 (%s)',
  kind => {
    const parent = join(directory, 'parent');
    const replacement = join(directory, 'replacement');
    mkdirSync(parent);
    const project = parseCreateArgs(args('parent/app'));
    renameSync(parent, join(directory, 'saved'));
    mkdirSync(replacement);
    if (kind === 'symlink') symlinkSync(replacement, parent, 'dir');
    else mkdirSync(parent);
    expect(() => createProject(project, snapshot())).toThrow(
      '상위 폴더가 변경'
    );
    expect(existsSync(join(parent, 'app'))).toBe(false);
    expect(existsSync(join(replacement, 'app'))).toBe(false);
  }
);

test('검증 후 다른 작업이 생성한 경로도 지우지 않는다', () => {
  const project = parseCreateArgs(args('app'));
  mkdirSync(project.target);
  writeFileSync(join(project.target, 'original.txt'), 'original');
  expect(() => createProject(project, snapshot())).toThrow('생성에 실패');
  expect(readFileSync(join(project.target, 'original.txt'), 'utf8')).toBe(
    'original'
  );
});

test('잘못된 템플릿 경로는 파일을 쓰기 전에 거부한다', () => {
  const project = parseCreateArgs(args('app'));
  expect(() =>
    createProject(project, snapshot({ '../outside': encode('invalid') }))
  ).toThrow('잘못된 파일 경로');
  expect(existsSync(project.target)).toBe(false);
  expect(existsSync(join(directory, 'outside'))).toBe(false);
});

test('중간 파일 충돌이 생기면 이번 실행의 결과만 정리한다', () => {
  const project = parseCreateArgs(args('app'));
  writeFileSync(join(directory, 'original'), 'original');
  expect(() =>
    createProject(
      project,
      snapshot({
        partial: encode('file'),
        'partial/child': encode('collision'),
      })
    )
  ).toThrow('생성에 실패');
  expect(existsSync(project.target)).toBe(false);
  expect(readFileSync(join(directory, 'original'), 'utf8')).toBe('original');
});

test.each(['edit', 'replace', 'symlink', 'hardlink', 'parent'])(
  '생성 실패 전에 변경된 사용자 경로를 보존한다 (%s)',
  mode => {
    const project = parseCreateArgs(args('app'));
    const result = spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '--eval',
        `
          import assert from 'node:assert/strict';
          import fs from 'node:fs';
          import { syncBuiltinESMExports } from 'node:module';
          import { join } from 'node:path';
          const [script, target, mode, source] = process.argv.slice(1);
          const file = join(target, 'package.json');
          const saved = target + '.saved';
          const { writeFileSync } = fs;
          let writes = 0;
          fs.writeFileSync = (...args) => {
            if (++writes !== 2) return writeFileSync(...args);
            if (mode === 'edit') writeFileSync(file, 'user');
            if (mode === 'hardlink') fs.linkSync(file, saved);
            if (mode === 'parent') {
              fs.renameSync(target, saved);
              fs.symlinkSync(saved, target, 'dir');
            }
            if (mode === 'replace' || mode === 'symlink') {
              fs.renameSync(file, saved);
              if (mode === 'replace') fs.copyFileSync(saved, file);
              else fs.symlinkSync(saved, file);
            }
            throw new Error('disk full');
          };
          syncBuiltinESMExports();
          const { createProject } = await import(script);
          assert.throws(
            () => createProject({ target, name: 'app' }, JSON.parse(source)),
            /disk full.*정리하지 못한 경로/
          );
        `,
        new URL('./createProject.mjs', import.meta.url).href,
        project.target,
        mode,
        JSON.stringify(snapshot()),
      ],
      { encoding: 'utf8' }
    );
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    const file = join(project.target, 'package.json');
    if (mode === 'edit') expect(readFileSync(file, 'utf8')).toBe('user');
    else expect(JSON.parse(readFileSync(file, 'utf8')).name).toBe('app');
    if (mode === 'symlink') expect(lstatSync(file).isSymbolicLink()).toBe(true);
    if (mode === 'parent')
      expect(lstatSync(project.target).isSymbolicLink()).toBe(true);
    if (mode !== 'parent')
      expect(existsSync(join(project.target, 'package-lock.json'))).toBe(false);
  }
);

test.each([true, false])(
  '생성 진입점의 JSON 계획은 파일을 쓰지 않는다 · 미리보기 %s',
  enabled => {
    const command = [
      ...args('preview'),
      ...(enabled ? ['--dry-run'] : []),
      '--json',
    ];
    const result = spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `const { runCreate } = await import(process.argv[1]);
       await runCreate(JSON.parse(process.argv[2]), () => JSON.parse(process.argv[3]));`,
        new URL('./createProject.mjs', import.meta.url).href,
        JSON.stringify(command),
        JSON.stringify(snapshot()),
      ],
      { encoding: 'utf8' }
    );
    expect(result.stderr).toBe('');
    expect(result.status).toBe(enabled ? 0 : 1);
    expect(result.stdout).not.toContain(directory);
    const report = JSON.parse(result.stdout);
    expect(report).toMatchObject({
      version: 1,
      command: 'create',
      ok: enabled,
    });
    if (enabled)
      expect(report.files).toContainEqual({
        path: 'package.json',
        action: 'create',
      });
    else expect(report.issue).toBe('plan.usage');
    expect(existsSync(join(directory, 'preview'))).toBe(false);
  }
);

test('실행 진입점은 잘못된 명령에 실패 코드를 설정한다', async () => {
  const oldCode = process.exitCode;
  const stderr = import.meta.jest
    .spyOn(process.stderr, 'write')
    .mockImplementation(() => true);
  try {
    await runCreate(args('service', 'unknown'), snapshot);
    expect(process.exitCode).toBe(1);
    expect(stderr).toHaveBeenCalledWith(
      expect.stringContaining('지원하지 않는 템플릿')
    );
    expect(existsSync(join(directory, 'service'))).toBe(false);
  } finally {
    process.exitCode = oldCode;
    stderr.mockRestore();
  }
});
