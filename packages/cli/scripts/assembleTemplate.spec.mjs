import { execFileSync, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  linkSync,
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
import { dirname, join, posix } from 'node:path';

import {
  assembleBundle,
  assembleTemplate,
  readTemplateFile,
} from './assembleTemplate.mjs';
import { cleanTemplate, writeTemplate } from './templateFile.mjs';

let bundle;
beforeAll(() => {
  bundle = assembleBundle();
}, 30000);

describe.each([
  ['next', 'starter'],
  ['admin', 'admin'],
])('%s 독립 앱', (name, app) => {
  let template;
  const readJson = path =>
    JSON.parse(Buffer.from(template.files[path], 'base64').toString('utf8'));

  beforeAll(() => {
    template = bundle.templates[name];
  });

  test('템플릿에 필요한 소스·테스트·공개 UI·공통 규칙을 포함한다', () => {
    const paths = Object.keys(template.files);
    const guide = Buffer.from(template.files['AGENTS.md'], 'base64').toString();
    expect(guide).toContain('.agents/rules/');
    if (name === 'next') {
      expect(guide).toContain('<!-- BEGIN:nextjs-agent-rules -->');
      expect(guide).toContain('<!-- BEGIN:nextjs-agent-upgrade -->');
      expect(paths).toEqual(
        expect.arrayContaining([
          'src/app/page.tsx',
          'src/app/Page.spec.tsx',
          'vendor/typescript-config/next.json',
          '.agents/skills/fsd-refactor/SKILL.md',
        ])
      );
      expect(paths).not.toContain('vite.config.ts');
    } else {
      expect(guide).toContain('관리자');
      expect(paths).toEqual(
        expect.arrayContaining([
          'index.html',
          'vite.config.ts',
          'playwright.config.ts',
          'e2e/admin.e2e.ts',
          'src/app/api/index.ts',
          'src/app/api/index.spec.tsx',
          'src/features/session-access/index.ts',
          'src/shared/api/resource.ts',
          'src/shared/ui/data-list/model/useServerRows.ts',
          'scripts/jest.mjs',
          'src/app/main.tsx',
          'src/app/routes.spec.tsx',
          'src/views/members/ui/MembersView.spec.tsx',
          'src/views/posts/ui/PostsView.tsx',
          'src/shared/ui/markdown-editor/MarkdownEditor.tsx',
          'src/shared/ui/data-list/index.ts',
          'vendor/eslint-config/react.mjs',
          'vendor/typescript-config/react.json',
        ])
      );
      expect(
        paths.some(path => /(?:^|\/)next\.|tanstack-query|\/mocks\//.test(path))
      ).toBe(false);
    }
    expect(paths).toEqual(
      expect.arrayContaining([
        'vendor/ui/src/index.ts',
        'vendor/eslint-config/fsd.mjs',
        '.agents/rules/architecture/fsd-architecture.md',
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
      [`apps/${app}/`, ''],
      ['packages/ui/', 'vendor/ui/'],
      ['packages/eslint-config/', 'vendor/eslint-config/'],
      ['packages/typescript-config/', 'vendor/typescript-config/'],
    ];
    const omitted = sources.flatMap(([from, to]) =>
      execFileSync(
        'git',
        [
          'ls-files',
          '-z',
          '--full-name',
          '--cached',
          '--others',
          '--exclude-standard',
          `:/${from}`,
        ],
        {
          encoding: 'utf8',
        }
      )
        .split('\0')
        .filter(
          file => file && !(to + file.slice(from.length) in template.files)
        )
    );

    // 새 파일이 여기에 나타나면 assembleTemplate.mjs의 목록에 넣는다. 키트에서만 쓰는 파일이면 아래에 적는다.
    expect(omitted).toEqual([
      'packages/ui/eslint.config.mjs',
      'packages/ui/tsconfig.json',
      'packages/eslint-config/boundaries.spec.mjs',
      'packages/eslint-config/eslint.config.mjs',
      'packages/eslint-config/jest.config.mjs',
      ...(name === 'admin'
        ? [
            'packages/eslint-config/next.mjs',
            'packages/typescript-config/next.json',
            'packages/typescript-config/node.json',
          ]
        : []),
    ]);
  });

  test('잠금 파일은 허용된 로컬 패키지만 연결하고 외부 의존성을 고정한다', () => {
    const manifest = readJson('package.json');
    const lock = readJson('package-lock.json');
    expect(manifest.workspaces).toBeUndefined();
    expect(lock.packages['node_modules/ws'].version).toBe(
      manifest.overrides.ws
    );
    const paths = Object.keys(lock.packages);
    if (name === 'next') {
      expect(paths).toContain('node_modules/next');
      expect(
        paths.some(path =>
          /node_modules\/(?:vite|@vitejs|react-router|react-router-dom)(?:\/|$)/.test(
            path
          )
        )
      ).toBe(false);
    } else {
      expect(manifest.scripts.test).toBe(
        'node --experimental-vm-modules scripts/jest.mjs'
      );
      expect(manifest.scripts['dev:api']).toBe('vite --mode api');
      expect(manifest.scripts['start:api']).toBe('vite preview --mode api');
      expect(manifest.scripts['build:api']).toContain('vite build --mode api');
      expect(manifest.devDependencies).toHaveProperty('@jest/globals');
      expect(manifest.devDependencies).toHaveProperty('playwright');
      expect(lock.packages['node_modules/playwright'].dev).toBe(true);
      expect(paths).toContain('node_modules/vite');
      expect(paths).toContain('node_modules/react-router');
      expect(
        paths.some(path =>
          /node_modules\/(?:next|@next|eslint-config-next|@tanstack\/(?:eslint-plugin-query|react-query|react-query-devtools|query-core)|msw)(?:\/|$)/.test(
            path
          )
        )
      ).toBe(false);
    }
    for (const pkg of ['ui', 'eslint-config', 'typescript-config']) {
      const vendor = readJson(`vendor/${pkg}/package.json`);
      for (const path of Object.values(vendor.exports))
        expect(template.files).toHaveProperty([
          `vendor/${pkg}/${path.slice(2)}`,
        ]);
    }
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
      mkdirSync(join(root, `apps/${app}`), { recursive: true });
      writeFileSync(join(root, 'external.mjs'), 'placeholder');
      symlinkSync(
        join(root, 'external.mjs'),
        join(root, `apps/${app}/eslint.config.mjs`)
      );
      expect(() => assembleTemplate(name, root)).toThrow(
        '템플릿 원본에 symlink'
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('공통 에이전트 규칙의 키트 전용 구간과 깨진 링크를 제외한다', () => {
    for (const [path, value] of Object.entries(template.files)) {
      if (!path.endsWith('.md')) continue;
      const content = Buffer.from(value, 'base64').toString('utf8');
      if (name === 'admin')
        expect(content).not.toMatch(
          /Next\.js|nextjs-agent|next\/jest|TanStack Query/
        );
      for (const [, link] of content.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
        if (link.startsWith('https://') || link.endsWith('/')) continue;
        expect(template.files).toHaveProperty([
          posix.join(posix.dirname(path), link),
        ]);
      }
      expect(content).not.toMatch(
        /<!-- kit-only:|next-auth|@toast-ui|dompurify|apps\/(?:starter|playground|admin)|migration-history\.md|\(.*auth\.md\)/i
      );
    }
  });
});

test('패키징한 CLI가 원본 저장소 없이 선택한 템플릿을 복원한다', () => {
  const root = mkdtempSync(join(tmpdir(), 'frontend-kit-packed-test-'));
  try {
    mkdirSync(join(root, 'src'));
    for (const file of ['src/bin.mjs', 'src/createProject.mjs'])
      copyFileSync(file, join(root, file));
    writeFileSync(join(root, 'template.json'), JSON.stringify(bundle));
    for (const name of ['next', 'admin']) {
      execFileSync(
        process.execPath,
        ['src/bin.mjs', 'create', name, '--template', name],
        { cwd: root }
      );
      const read = file =>
        JSON.parse(readFileSync(join(root, name, file), 'utf8'));
      const manifest = read('package.json');
      const lock = read('package-lock.json');
      expect(manifest.name).toBe(name);
      expect(lock.packages[''].name).toBe(name);
      expect(manifest.dependencies).toHaveProperty(
        name === 'next' ? 'next' : 'react-router'
      );
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('CRLF로 체크아웃한 소스와 규칙, 숨김 파일의 줄바꿈을 LF로 통일한다', () => {
  const root = mkdtempSync(join(tmpdir(), 'frontend-kit-crlf-'));
  try {
    for (const file of ['page.tsx', 'AGENTS.md', '.gitignore']) {
      writeFileSync(join(root, file), '첫 줄\r\n둘째 줄\r\n');
      expect(readTemplateFile(root, file).toString()).toBe('첫 줄\n둘째 줄\n');
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

describe('패키징 재시도와 정리', () => {
  let root;
  let file;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'frontend-kit-repack-'));
    file = join(root, 'template.json');
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  test('이전 형식과 현재 형식이 남아 있어도 다시 조립하고 정리한다', () => {
    writeFileSync(file, JSON.stringify(bundle.templates.next));
    writeTemplate(bundle, file);
    expect(JSON.parse(readFileSync(file, 'utf8')).format).toBe(2);
    writeTemplate(bundle, file);
    expect(readFileSync(file, 'utf8')).toBe(JSON.stringify(bundle));
    cleanTemplate(bundle, file);
    expect(existsSync(file)).toBe(false);
    writeTemplate(bundle, file);
    cleanTemplate(bundle, file);
    expect(existsSync(file)).toBe(false);
  });

  test('다시 마운트하거나 무관한 디렉터리를 읽지 못해도 중단된 연결을 확인한다', () => {
    const snapshot = { format: 1, files: {} };
    const result = spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '--eval',
        `
          import fs from 'node:fs';
          import { syncBuiltinESMExports } from 'node:module';
          import { join, dirname } from 'node:path';
          const [script, target] = process.argv.slice(1);
          const snapshot = { format: 1, files: {} };
          const dir = dirname(target);
          const denied = join(dir, '.pack-000000');
          fs.mkdirSync(denied);
          const { lstatSync, readdirSync, linkSync } = fs;
          let remounted = false;
          fs.lstatSync = (path, options) => {
            if (path.startsWith(denied)) {
              throw Object.assign(new Error('denied'), { code: 'EACCES' });
            }
            const stat = lstatSync(path, options);
            if (stat && remounted && options?.bigint) stat.dev += 1n;
            return stat;
          };
          fs.readdirSync = (path, ...args) => {
            if (path === denied) throw Object.assign(new Error('denied'), { code: 'EACCES' });
            const entries = readdirSync(path, ...args);
            return path === dir ? entries.sort((a, b) => a.name.localeCompare(b.name)) : entries;
          };
          fs.linkSync = (from, to) => {
            linkSync(from, to);
            if (!remounted && to === target) {
              // 중단 직후 남은 두 이름을 재현한다.
              remounted = true;
              writeTemplate(snapshot, target);
            }
          };
          syncBuiltinESMExports();
          const { writeTemplate } = await import(script);
          writeTemplate(snapshot, target);
        `,
        new URL('./templateFile.mjs', import.meta.url).href,
        file,
      ],
      { encoding: 'utf8' }
    );
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(readFileSync(file, 'utf8')).toBe(JSON.stringify(snapshot));
    expect(lstatSync(file).nlink).toBe(1);
  });

  test('복사 프로세스는 전용 디렉터리 밖의 원본을 가져가지 않는다', () => {
    const source = join(root, 'user.json');
    writeFileSync(source, 'original');
    const result = spawnSync(process.execPath, [
      join(import.meta.dirname, 'templateFile.mjs'),
      '--copy-exclusive',
      source,
      file,
    ]);
    expect(result.status).not.toBe(0);
    expect(readFileSync(source, 'utf8')).toBe('original');
    expect(existsSync(file)).toBe(false);
  });

  function withoutLinks(mode) {
    return spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '--eval',
        `
          import fs from 'node:fs';
          import child from 'node:child_process';
          import { syncBuiltinESMExports } from 'node:module';
          const [script, target, mode] = process.argv.slice(1);
          const { renameSync } = fs;
          const { execFileSync } = child;
          if (mode !== 'swap') fs.linkSync = () => {
            if (mode === 'race') fs.writeFileSync(target, 'original', { flag: 'wx' });
            if (mode === 'unsupported') throw Object.assign(new Error('unsupported'), { code: 'EISDIR' });
            throw Object.assign(new Error('no hard links'), { code: 'EPERM' });
          };
          fs.renameSync = (from, to) => {
            if (mode === 'swap' && from === target) fs.writeFileSync(target, 'new contents');
            return renameSync(from, to);
          };
          child.execFileSync = (program, args, options) => {
            if (mode === 'before') process.exit(78);
            if (mode === 'success' || mode === 'unsupported' || mode === 'replaced' || mode === 'moved' || mode.startsWith('retry-')) return execFileSync(program, args, options);
            const hook = 'data:text/javascript,' + encodeURIComponent([
              "import fs from 'node:fs';",
              "import { syncBuiltinESMExports } from 'node:module';",
              "const { writeSync, openSync, fstatSync, lstatSync } = fs;",
              "const mode = process.env.COPY_PROBE;",
              "const target = process.argv.at(-2);",
              "let copy;",
              "const unlink = fs.unlinkSync;",
              "const rename = fs.renameSync;",
              "if (mode === 'receipt-error') fs.renameSync = (from, to) => {",
              "  if (to.includes('copy-')) throw Object.assign(new Error('full'), { code:'ENOSPC' });",
              "  return rename(from, to);",
              "};",
              "if (mode === 'space-interrupted') fs.unlinkSync = file => {",
              "  unlink(file);",
              "  if (file.includes('copy-')) process.exit(75);",
              "};",
              "fs.openSync = (file, flags, ...args) => {",
              "  const fd = openSync(file, flags, ...args);",
              "  if (flags !== 'ax+' || file !== target) return fd;",
              "  copy = fd;",
              "  if (mode === 'opened') process.exit(76);",
              "  if (mode === 'early') fs.writeFileSync(file, 'user-edited');",
              "  return fd;",
              "};",
              "function volume(stat) {",
              "  if (stat && mode === 'unstable' && stat.size === 0n) stat.ino = -1n;",
              "  if (stat && mode === 'changed') stat.birthtimeNs = stat.ctimeNs;",
              "  if (stat && mode === 'no-time') stat.birthtimeNs = 0n;",
              "  if (stat && mode === 'birth') stat.birthtimeNs = 91n;",
              "  if (stat && mode === 'change-only') stat.birthtimeNs = stat.ctimeNs = 91n;",
              "  if (stat && mode === 'same-clock') stat.ctimeNs = stat.birthtimeNs = 81n;",
              "  return stat;",
              "}",
              "fs.fstatSync = (...args) => volume(fstatSync(...args));",
              "fs.lstatSync = (...args) => volume(lstatSync(...args));",
              "fs.writeSync = (fd, bytes, start, length, position) => {",
              "  if (fd !== copy) return writeSync(fd, bytes, start, length, position);",
              "  if (mode === 'after-prefix' || mode === 'after-empty') {",
              "    const written = writeSync(fd, bytes, start, length, position);",
              "    fs.writeFileSync(target, mode === 'after-prefix' ? '{' : '');",
              "    return written;",
              "  }",
              "  if (mode === 'validation-failure') {",
              "    const written = writeSync(fd, bytes, start, 3, position);",
              "    const read = fs.readFileSync;",
              "    fs.readFileSync = (...args) => {",
              "      if (args[0] === target) {",
              "        fs.readFileSync = read; syncBuiltinESMExports();",
              "        throw Object.assign(new Error('fault'), { code: 'EIO' });",
              "      }",
              "      return read(...args);",
              "    };",
              "    syncBuiltinESMExports();",
              "    return written;",
              "  }",
              "  if (mode === 'after-final' || mode === 'same-size') {",
              "    if (!start) return writeSync(fd, bytes, start, length-1, position);",
              "    if (mode === 'same-size') fs.writeFileSync(target, Buffer.alloc(start,88));",
              "    const written = writeSync(fd, bytes, start, length, position);",
              "    if (mode === 'after-final') fs.writeFileSync(target, '{}');",
              "    return written;",
              "  }",
              "  if (mode === 'after-write') {",
              "    const written = writeSync(fd, bytes, start, length, position);",
              "    fs.appendFileSync(target, Buffer.concat([Buffer.from('added'), bytes]));",
              "    return written;",
              "  }",
              "  if (mode === 'interleave') {",
              "    const other = openSync(target, 'r+');",
              "    writeSync(other, Buffer.from('X'), 0, 1, 0);",
              "    fs.closeSync(other);",
              "    return writeSync(fd, bytes, start, length, position);",
              "  }",
              "  if (mode === 'short-edit') {",
              "    const written = writeSync(fd, bytes, start, 1, position);",
              "    const other = openSync(target, 'r+');",
              "    writeSync(other, Buffer.from('X'), 0, 1, 1);",
              "    fs.closeSync(other);",
              "    return written;",
              "  }",
              "  if (mode.startsWith('tail-')) {",
              "    if (!start) return writeSync(fd, bytes, 0, length - 16, position);",
              "    if (length === 16) {",
              "      const written = writeSync(fd, bytes, start, 1, position);",
              "      if (mode === 'tail-stop') process.exit(77);",
              "      return written;",
              "    }",
              "  if (mode === 'tail-short') {",
              "    fs.writeFileSync(target, '{}');",
              "    return writeSync(fd, bytes, start, length, position);",
              "  }",
              "  if (mode === 'tail-interleave') {",
              "    fs.writeFileSync(target, Buffer.alloc(bytes.length, 88));",
              "    return writeSync(fd, bytes, start, length, position);",
              "  }",
              "    if (mode === 'tail-edit') fs.appendFileSync(target, 'user-added');",
              "    throw Object.assign(new Error('fault'), { code: 'EIO' });",
              "  }",
              "  if (mode.startsWith('space')) {",
              "    if (mode !== 'space') writeSync(fd, bytes, start, 2, position);",
              "    throw Object.assign(new Error('full'), { code: 'ENOSPC' });",
              "  }",
              "  if (mode === 'append' || mode === 'edit' || mode === 'replace') {",
              "    const written = writeSync(fd, bytes, start, 1, position);",
              "    if (mode === 'replace') fs.renameSync(target, target+'.old');",
              "    if (mode === 'append') fs.appendFileSync(target, 'user-added');",
              "    else fs.writeFileSync(target, 'user-edited');",
              "    return written;",
              "  }",
              "  if (mode === 'chunks') return writeSync(fd, bytes, start, Math.min(length, 3), position);",
              "  if (mode === 'unstable' && !start) return writeSync(fd, bytes, start, length, position);",
              "  const amount = mode === 'written' ? length - 1 : mode === 'empty' ? 0 : mode === 'stop' ? 4 : 1;",
              "  if (amount) writeSync(fd, bytes, start, amount, position);",
              "  process.exit(77);",
              "};",
              "syncBuiltinESMExports();",
            ].join('\\n'));
            return execFileSync(program, ['--import', hook, ...args], { ...options, env: { ...process.env, COPY_PROBE: mode } });
          };
          if (mode === 'moved') {
            const lstat = fs.lstatSync;
            fs.lstatSync = (path, options) => {
              const stat = lstat(path, options);
              if (stat && options?.bigint && path !== target && path.endsWith('template.json')) stat.ino += 1n;
              return stat;
            };
          }
          if (mode === 'replaced') {
            const lstat = fs.lstatSync;
            const original = lstat(target+'.old', { bigint: true });
            fs.lstatSync = (path, options) => {
              const stat = lstat(path, options);
              if (stat && options?.bigint && path.endsWith('template.json'))
                stat.birthtimeNs = original.birthtimeNs;
              return stat;
            };
          }
          if (mode === 'retry-change-only' || mode === 'retry-reused-number') {
            const { lstatSync, fstatSync } = fs;
            const change = stat => {
              if (stat && typeof stat.ino === 'bigint') stat.birthtimeNs = stat.ctimeNs = 101n;
              return stat;
            };
            fs.lstatSync = (...args) => {
              const stat = change(lstatSync(...args));
              if (mode === 'retry-reused-number' && args[0] !== target && stat && typeof stat.ino === 'bigint')
                stat.birthtimeNs = stat.ctimeNs = 91n;
              return stat;
            };
            fs.fstatSync = (...args) => change(fstatSync(...args));
          }
          if (mode.startsWith('retry-')) {
            const lstat = fs.lstatSync;
            fs.lstatSync = (path, options) => {
              const stat = lstat(path, options);
              if (!stat || !options?.bigint || !path.endsWith('template.json')) return stat;
              if (mode === 'retry-reused') stat.birthtimeNs = stat.ctimeNs;
              if (mode === 'retry-no-time') stat.birthtimeNs = 0n;
              if (mode === 'retry-changed') stat.birthtimeNs += 1000000n;
              return stat;
            };
          }
          syncBuiltinESMExports();
          const { writeTemplate } = await import(script);
          writeTemplate({ format: 1, files: {} }, target);
        `,
        new URL('./templateFile.mjs', import.meta.url).href,
        file,
        mode,
      ],
      { encoding: 'utf8' }
    );
  }

  test.each(['stop', 'unstable', 'empty', 'written', 'no-time', 'changed'])(
    '복사가 중단된 출력은 원본과 대조해 보관한다 (%s)',
    mode => {
      expect(withoutLinks(mode).status).not.toBe(0);
      const snapshot = { format: 1, files: {} };
      const bytes = Buffer.from(JSON.stringify(snapshot));
      const lengths = {
        empty: 0,
        written: bytes.length - 1,
        stop: 4,
        unstable: 2,
      };
      const partial = readFileSync(file);
      expect(partial).toEqual(bytes.subarray(0, lengths[mode] ?? 1));
      expect(() => cleanTemplate(snapshot, file)).toThrow('보존');
      expect(() =>
        writeTemplate({ format: 1, files: { a: 'a' } }, file)
      ).toThrow('보존');
      const retried = withoutLinks('retry-' + mode);
      expect(retried.status).toBe(0);
      const saved = retried.stderr.trim().split(': ').at(-1);
      expect(readFileSync(saved)).toEqual(partial);
      expect(readFileSync(file, 'utf8')).toBe(JSON.stringify(snapshot));
      cleanTemplate(snapshot, file);
      writeFileSync(file, partial);
      expect(() => writeTemplate(snapshot, file)).toThrow('보존');
    }
  );

  test('다음 형식으로 패키징할 때 같은 Next 원본의 부분 복사본만 보관한다', () => {
    expect(withoutLinks('stop').status).not.toBe(0);
    const partial = readFileSync(file);
    const next = { format: 1, files: {} };
    const upgraded = { format: 2, templates: { next, admin: next } };
    const changed = {
      format: 2,
      templates: { next: { ...next, files: { changed: 'YQ==' } }, admin: next },
    };
    expect(() => writeTemplate(changed, file)).toThrow('보존');
    expect(readFileSync(file)).toEqual(partial);
    const warn = import.meta.jest
      .spyOn(console, 'warn')
      .mockImplementation(() => {});
    try {
      writeTemplate(upgraded, file);
      expect(readFileSync(file, 'utf8')).toBe(JSON.stringify(upgraded));
      cleanTemplate(upgraded, file);
      expect(existsSync(file)).toBe(false);
      expect(warn).toHaveBeenCalledTimes(1);
      const saved = warn.mock.calls[0][0].split(': ').at(-1);
      expect(readFileSync(saved)).toEqual(partial);
      expect(readFileSync(join(dirname(saved), 'source.json'), 'utf8')).toBe(
        JSON.stringify(next)
      );
    } finally {
      warn.mockRestore();
    }
  });

  test.each(['space', 'space-partial', 'tail-error'])(
    '첫 쓰기나 마지막 쓰기에 실패하면 다음 실행에서 다시 패키징한다 (%s)',
    mode => {
      expect(withoutLinks(mode).status).not.toBe(0);
      expect(withoutLinks('success').status).toBe(0);
      expect(readFileSync(file, 'utf8')).toBe(
        JSON.stringify({ format: 1, files: {} })
      );
    }
  );

  test.each(['early', 'append', 'edit', 'replace'])(
    '복사 도중 사용자가 바꾼 파일을 보존한다 (%s)',
    mode => {
      expect(withoutLinks(mode).status).not.toBe(0);
      const contents = readFileSync(file);
      if (mode === 'append')
        expect(contents.subarray(-10).toString()).toBe('user-added');
      else expect(contents.toString()).toBe('user-edited');
      expect(withoutLinks('success').status).not.toBe(0);
      expect(readFileSync(file)).toEqual(contents);
    }
  );

  test('검사와 쓰기 사이에 다른 핸들이 남긴 바이트를 덮어쓰지 않는다', () => {
    expect(withoutLinks('interleave').status).not.toBe(0);
    const contents = readFileSync(file);
    expect(contents.toString()).toBe('X');
    expect(withoutLinks('success').status).not.toBe(0);
    expect(readFileSync(file)).toEqual(contents);
  });

  test('마지막 쓰기 바로 전에 저장된 사용자 내용도 덮어쓰지 않는다', () => {
    expect(withoutLinks('tail-interleave').status).not.toBe(0);
    const contents = readFileSync(file);
    const size = JSON.stringify({ format: 1, files: {} }).length;
    expect(contents).toEqual(Buffer.alloc(size, 88));
    expect(withoutLinks('success').status).not.toBe(0);
    expect(readFileSync(file)).toEqual(contents);
  });

  test('마지막 쓰기 바로 전에 저장된 짧은 파일에 조립본을 남기지 않는다', () => {
    expect(withoutLinks('tail-short').status).not.toBe(0);
    expect(readFileSync(file, 'utf8')).toBe('{}');
    expect(withoutLinks('success').status).not.toBe(0);
    expect(readFileSync(file, 'utf8')).toBe('{}');
  });

  test('생성 시각이 다른 파일은 번호가 같아도 옮기지 않는다', () => {
    expect(withoutLinks('birth').status).not.toBe(0);
    writeFileSync(file, '');
    expect(withoutLinks('retry-reused').status).not.toBe(0);
    expect(readFileSync(file, 'utf8')).toBe('');
  });

  test('공간 부족을 처리하다 다시 중단돼도 복사를 재시도한다', () => {
    expect(withoutLinks('space-interrupted').status).not.toBe(0);
    expect(withoutLinks('success').status).toBe(0);
    expect(readFileSync(file, 'utf8')).toBe(
      JSON.stringify({ format: 1, files: {} })
    );
  });

  test.each(['after-empty', 'after-prefix'])(
    '쓰기 직후 사용자가 줄인 파일은 복사 오류로 간주하지 않는다 (%s)',
    mode => {
      expect(withoutLinks(mode).status).not.toBe(0);
      expect(readFileSync(file, 'utf8')).toBe(
        mode === 'after-prefix' ? '{' : ''
      );
      expect(withoutLinks('success').status).not.toBe(0);
      expect(readFileSync(file, 'utf8')).toBe(
        mode === 'after-prefix' ? '{' : ''
      );
    }
  );

  test('복사한 길이만큼 사용자가 채운 경우에도 마지막 쓰기를 구분한다', () => {
    expect(withoutLinks('same-size').status).not.toBe(0);
    const size = JSON.stringify({ format: 1, files: {} }).length;
    expect(readFileSync(file)).toEqual(Buffer.alloc(size - 1, 88));
  });

  test('마지막 쓰기 직후에 저장한 JSON의 닫는 괄호는 사용자에게 남긴다', () => {
    expect(withoutLinks('after-final').status).not.toBe(0);
    expect(readFileSync(file, 'utf8')).toBe('{}');
  });

  test('복사 중에 읽기만 실패한 파일도 기록을 유지해 재시도한다', () => {
    expect(withoutLinks('validation-failure').status).not.toBe(0);
    expect(withoutLinks('success').status).toBe(0);
    expect(readFileSync(file, 'utf8')).toBe(
      JSON.stringify({ format: 1, files: {} })
    );
  });

  test('처음에 두 시각이 같아도 새 빈 파일은 옮기지 않는다', () => {
    expect(withoutLinks('same-clock').status).not.toBe(0);
    writeFileSync(file, '');
    expect(withoutLinks('success').status).not.toBe(0);
    expect(readFileSync(file, 'utf8')).toBe('');
  });

  test('생성 시각을 양쪽 핸들 모두 변경 시각으로 반환해도 부분 파일을 보관한다', () => {
    expect(withoutLinks('change-only').status).not.toBe(0);
    const previous = readFileSync(file);
    const retried = withoutLinks('retry-change-only');
    expect(retried.status).toBe(0);
    expect(readFileSync(retried.stderr.trim().split(': ').at(-1))).toEqual(
      previous
    );
  });

  test('번호가 같아도 복구 원본과 달리 생성 시각이 바뀐 파일은 제자리에 남긴다', () => {
    expect(withoutLinks('change-only').status).not.toBe(0);
    writeFileSync(file, '{');
    expect(withoutLinks('retry-reused-number').status).not.toBe(0);
    expect(readFileSync(file, 'utf8')).toBe('{');
  });

  test('첫 복사 기록을 만들다 공간이 소진되어도 재시도할 수 있다', () => {
    expect(withoutLinks('receipt-error').status).not.toBe(0);
    expect(withoutLinks('success').status).toBe(0);
    expect(readFileSync(file, 'utf8')).toBe(
      JSON.stringify({ format: 1, files: {} })
    );
  });

  test('쓰기 직후 추가된 내용의 끝이 같은 경우에도 잘라내지 않는다', () => {
    expect(withoutLinks('after-write').status).not.toBe(0);
    const bytes = Buffer.from(JSON.stringify({ format: 1, files: {} }));
    expect(readFileSync(file)).toEqual(
      Buffer.concat([bytes, Buffer.from('added'), bytes])
    );
  });

  test('마지막 쓰기 도중 강제로 종료해도 다음 실행에서 복구한다', () => {
    expect(withoutLinks('tail-stop').status).not.toBe(0);
    const contents = readFileSync(file);
    const retried = withoutLinks('success');
    expect(retried.status).toBe(0);
    const saved = retried.stderr.trim().split(': ').at(-1);
    expect(readFileSync(saved)).toEqual(contents);
    expect(readFileSync(file, 'utf8')).toBe(
      JSON.stringify({ format: 1, files: {} })
    );
  });

  test('본문 쓰기가 나뉘면 다음 쓰기 전에 사용자의 수정을 확인한다', () => {
    expect(withoutLinks('short-edit').status).not.toBe(0);
    const contents = readFileSync(file);
    expect(contents.subarray(0, 2).toString()).toBe('{X');
    expect(withoutLinks('success').status).not.toBe(0);
    expect(readFileSync(file)).toEqual(contents);
  });

  test('마지막 쓰기가 실패하더라도 사용자가 추가한 부분은 옮기지 않는다', () => {
    expect(withoutLinks('tail-edit').status).not.toBe(0);
    const contents = readFileSync(file);
    expect(contents.subarray(-10).toString()).toBe('user-added');
    expect(withoutLinks('success').status).not.toBe(0);
    expect(readFileSync(file)).toEqual(contents);
  });

  test('링크 미지원 오류가 EISDIR인 경우에도 새 파일에만 복사한다', () => {
    const snapshot = { format: 1, files: {} };
    expect(withoutLinks('unsupported').status).toBe(0);
    expect(readFileSync(file, 'utf8')).toBe(JSON.stringify(snapshot));
    cleanTemplate(snapshot, file);
    writeFileSync(file, 'original');
    expect(withoutLinks('unsupported').status).not.toBe(0);
    expect(readFileSync(file, 'utf8')).toBe('original');
  });

  test('본문을 여러 번에 나눠 쓰더라도 전체를 기록한다', () => {
    expect(withoutLinks('chunks').status).toBe(0);
    const snapshot = { format: 1, files: {} };
    expect(readFileSync(file, 'utf8')).toBe(JSON.stringify(snapshot));
    cleanTemplate(snapshot, file);
  });

  test('보관 경로에서 파일 번호가 달라져도 열린 복사본을 확인해 복구한다', () => {
    expect(withoutLinks('stop').status).not.toBe(0);
    const before = readFileSync(file);
    const retried = withoutLinks('moved');
    expect(retried.status).toBe(0);
    const saved = retried.stderr.trim().split(': ').at(-1);
    expect(readFileSync(saved)).toEqual(before);
    expect(readFileSync(file, 'utf8')).toBe(
      JSON.stringify({ format: 1, files: {} })
    );
  });

  test('임시 파일의 이름을 바꾸면서 파일 번호가 바뀌어도 복사한다', () => {
    expect(withoutLinks('moved').status).toBe(0);
    const snapshot = { format: 1, files: {} };
    expect(readFileSync(file, 'utf8')).toBe(JSON.stringify(snapshot));
    cleanTemplate(snapshot, file);
  });

  test('출력 생성 전에 중단되면 다음에 생긴 빈 파일에도 손대지 않는다', () => {
    expect(withoutLinks('before').status).toBe(78);
    writeFileSync(file, '', { flag: 'wx' });
    expect(withoutLinks('success').status).not.toBe(0);
    expect(readFileSync(file, 'utf8')).toBe('');
  });

  test('복사 프로세스가 생성 기록 전에 종료되면 소유권이 불명확한 파일을 보존한다', () => {
    expect(withoutLinks('opened').status).not.toBe(0);
    expect(readFileSync(file, 'utf8')).toBe('');
    const original = lstatSync(file).ino;
    expect(withoutLinks('success').status).not.toBe(0);
    expect(lstatSync(file).ino).toBe(original);
  });

  test.each(['', '{'])(
    '생성 시각이 같은 새 파일에도 기존 복사 기록을 쓰지 않는다 (%s)',
    contents => {
      expect(withoutLinks('stop').status).not.toBe(0);
      renameSync(file, file + '.old');
      writeFileSync(file, contents, { flag: 'wx' });
      const original = lstatSync(file).ino;
      expect(withoutLinks('replaced').status).not.toBe(0);
      expect(lstatSync(file).ino).toBe(original);
      expect(readFileSync(file, 'utf8')).toBe(contents);
    }
  );

  test('복사 중 파일의 사용자 편집을 보존한다', () => {
    expect(withoutLinks('stop').status).not.toBe(0);
    const edited = readFileSync(file);
    edited[3] = 120;
    writeFileSync(file, edited);
    expect(withoutLinks('success').status).not.toBe(0);
    expect(readFileSync(file)).toEqual(edited);
  });

  test('검사 도중 바뀌었거나 새로 생긴 출력은 보존한다', () => {
    expect(withoutLinks('stop').status).not.toBe(0);
    expect(withoutLinks('swap').status).not.toBe(0);
    expect(readFileSync(file, 'utf8')).toBe('new contents');
    rmSync(file);
    expect(withoutLinks('race').status).not.toBe(0);
    expect(readFileSync(file, 'utf8')).toBe('original');
  });

  test('출력 파일을 공개하다 중단돼도 완성된 내용으로 다시 패키징한다', () => {
    const interrupted = spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '--eval',
        `
          import fs from 'node:fs';
          import { syncBuiltinESMExports } from 'node:module';
          const [script, target] = process.argv.slice(1);
          const link = fs.linkSync;
          fs.linkSync = (from, to) => {
            link(from, to);
            if (to === target) process.exit(77);
          };
          fs.copyFileSync = (from, to) => {
            if (to !== target) throw new Error('unexpected copy');
            fs.writeFileSync(to, fs.readFileSync(from).subarray(0, 1), { flag: 'wx' });
            process.exit(77);
          };
          syncBuiltinESMExports();
          const { writeTemplate } = await import(script);
          writeTemplate({ format: 1, files: {} }, target);
        `,
        new URL('./templateFile.mjs', import.meta.url).href,
        file,
      ],
      { encoding: 'utf8' }
    );
    expect(interrupted.status).toBe(77);
    const snapshot = { format: 1, files: {} };
    expect(readFileSync(file, 'utf8')).toBe(JSON.stringify(snapshot));
    writeTemplate(snapshot, file);
    expect(lstatSync(file).nlink).toBe(1);
    cleanTemplate(snapshot, file);
    expect(existsSync(file)).toBe(false);
  });

  test('원본 형식이더라도 파일이나 내용이 바뀐 템플릿은 그대로 둔다', () => {
    const edited = structuredClone(bundle);
    const files = edited.templates.next.files;
    files['notes.txt'] = Buffer.from('keep this').toString('base64');
    const contents = JSON.stringify(edited);
    writeFileSync(file, contents);
    expect(() => writeTemplate(bundle, file)).toThrow('보존');
    expect(() => cleanTemplate(bundle, file)).toThrow('보존');
    expect(readFileSync(file, 'utf8')).toBe(contents);
  });

  test('패키징 이후 내용이 추가된 파일은 정리하지 않는다', () => {
    writeTemplate(bundle, file);
    const contents = readFileSync(file, 'utf8') + '\n';
    writeFileSync(file, contents);
    expect(() => cleanTemplate(bundle, file)).toThrow('보존');
    expect(readFileSync(file, 'utf8')).toBe(contents);
  });

  test.each([
    'original',
    '{"format":1,"files":{}}',
    '{"format":2,"templates":{"next":{},"admin":{}}}',
  ])('다른 파일을 덮어쓰거나 정리하지 않는다 (%s)', contents => {
    writeFileSync(file, contents);
    expect(() => writeTemplate(bundle, file)).toThrow('보존');
    expect(() => cleanTemplate(bundle, file)).toThrow('보존');
    expect(readFileSync(file, 'utf8')).toBe(contents);
  });

  test.each(['symlink', 'hardlink', 'broken'])(
    '링크와 원본을 보존한다 (%s)',
    kind => {
      const source = join(root, 'source');
      const contents = JSON.stringify(bundle.templates.next);
      if (kind !== 'broken') writeFileSync(source, contents);
      if (kind === 'hardlink') linkSync(source, file);
      else symlinkSync(source, file);
      const original = lstatSync(file);
      expect(() => writeTemplate(bundle, file)).toThrow('보존');
      expect(() => cleanTemplate(bundle, file)).toThrow('보존');
      expect(lstatSync(file).ino).toBe(original.ino);
      if (kind === 'broken') expect(existsSync(source)).toBe(false);
      else expect(readFileSync(source, 'utf8')).toBe(contents);
    }
  );
});
