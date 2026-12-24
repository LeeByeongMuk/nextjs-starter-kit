import { spawnSync } from 'node:child_process';
import {
  existsSync,
  linkSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { assembleTemplate } from './assembleTemplate.mjs';
import { cleanTemplate, writeTemplate } from './templateFile.mjs';

let template;
beforeAll(() => {
  template = assembleTemplate();
});

describe('패키징 재시도와 정리', () => {
  let root;
  let file;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'frontend-kit-repack-'));
    file = join(root, 'template.json');
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  test('중단된 패키징의 결과는 다시 조립하고 정리한다', () => {
    writeFileSync(file, JSON.stringify(template));
    writeTemplate(template, file);
    expect(JSON.parse(readFileSync(file, 'utf8')).format).toBe(1);
    writeTemplate(template, file);
    expect(readFileSync(file, 'utf8')).toBe(JSON.stringify(template));
    cleanTemplate(template, file);
    expect(existsSync(file)).toBe(false);
    writeTemplate(template, file);
    cleanTemplate(template, file);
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
            throw Object.assign(new Error('no hard links'), { code: 'EPERM' });
          };
          fs.renameSync = (from, to) => {
            if (mode === 'swap' && from === target) fs.writeFileSync(target, 'new contents');
            return renameSync(from, to);
          };
          child.execFileSync = (program, args, options) => {
            if (mode === 'before') process.exit(78);
            if (mode === 'success' || mode === 'replaced' || mode === 'moved' || mode.startsWith('retry-')) return execFileSync(program, args, options);
            const hook = 'data:text/javascript,' + encodeURIComponent([
              "import fs from 'node:fs';",
              "import { syncBuiltinESMExports } from 'node:module';",
              "const { writeSync, openSync } = fs;",
              "fs.openSync = (file, flags, ...args) => {",
              "  const fd = openSync(file, flags, ...args);",
              "  if (flags === 'wx' && process.env.COPY_PROBE === 'opened') process.exit(76);",
              "  if (flags === 'wx' && process.env.COPY_PROBE === 'early') fs.writeFileSync(file, 'user-edited');",
              "  return fd;",
              "};",
              "let first = true;",
              "const mode = process.env.COPY_PROBE;",
              "const target = process.argv.at(-2);",
              "fs.writeSync = (fd, bytes, start, length, position) => {",
              "  if (mode === 'short-edit' && first && position === 0) {",
              "    first = false;",
              "    const written = writeSync(fd, bytes, start, 1, position);",
              "    const other = openSync(target, 'r+');",
              "    writeSync(other, Buffer.from('X'), 0, 1, 1);",
              "    fs.closeSync(other);",
              "    return written;",
              "  }",
              "  if (mode === 'short-edit') return writeSync(fd, bytes, start, length, position);",
              "  if (mode === 'tail-error' || mode === 'tail-edit') {",
              "    if (position === 0) first = false;",
              "    if (first || !position) return writeSync(fd, bytes, start, length, position);",
              "    if (start === 0) return writeSync(fd, bytes, start, 1, position);",
              "    if (mode === 'tail-edit') fs.appendFileSync(target, 'user-added');",
              "    throw Object.assign(new Error('fault'), { code: 'EIO' });",
              "  }",
              "  if (first && (mode === 'space' || mode === 'space-partial')) {",
              "    if (mode === 'space-partial') writeSync(fd, bytes, start, 2, position);",
              "    throw Object.assign(new Error('full'), { code: 'ENOSPC' });",
              "  }",
              "  if (mode === 'append' || mode === 'edit' || mode === 'replace') {",
              "    const written = writeSync(fd, bytes, start, length, position);",
              "    if (first) {",
              "      first = false;",
              "      if (mode === 'replace') fs.renameSync(target, target+'.old');",
              "      if (mode === 'append') fs.appendFileSync(target, 'user-added');",
              "      else fs.writeFileSync(target, 'user-edited');",
              "    }",
              "    return written;",
              "  }",
              "  if (process.env.COPY_PROBE === 'chunks') return writeSync(fd, bytes, start, Math.min(length, 3), position);",
              "  if (position !== 0) return writeSync(fd, bytes, start, length, position);",
              "  if (process.env.COPY_PROBE === 'written') writeSync(fd, bytes, 0, length, 0);",
              "  else if (process.env.COPY_PROBE !== 'empty') writeSync(fd, bytes, 0, 1, 0);",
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
          if (mode.startsWith('retry-')) {
            const lstat = fs.lstatSync;
            fs.lstatSync = (path, options) => {
              const stat = lstat(path, options);
              if (!stat || !options?.bigint || !path.endsWith('template.json')) return stat;
              if (mode === 'retry-no-time') stat.birthtimeNs = 0n;
              if (mode === 'retry-changed') stat.birthtimeNs += 1000000n;
              if (mode === 'retry-unstable') stat.ino = path === target ? -1n : -2n;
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
      const end = bytes.length - 16;
      const prefix = mode === 'empty' ? 0 : mode === 'written' ? end : 1;
      const partial = readFileSync(file);
      expect(partial.subarray(0, prefix)).toEqual(bytes.subarray(0, prefix));
      expect(partial.subarray(prefix, end)).toEqual(Buffer.alloc(end - prefix));
      expect(partial.length).toBe(bytes.length);
      expect(partial.equals(bytes)).toBe(false);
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

  test.each(['space', 'space-partial', 'tail-error'])(
    '표식 기록에 실패하면 다음 실행에서 다시 패키징한다 (%s)',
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

  test('본문과 표식을 여러 번에 나눠 쓰더라도 전체를 기록한다', () => {
    expect(withoutLinks('chunks').status).toBe(0);
    const snapshot = { format: 1, files: {} };
    expect(readFileSync(file, 'utf8')).toBe(JSON.stringify(snapshot));
    cleanTemplate(snapshot, file);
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

  test('복사 프로세스가 표시 전에 종료되면 소유권이 불명확한 파일을 보존한다', () => {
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
    const edited = structuredClone(template);
    const files = edited.files;
    files['notes.txt'] = Buffer.from('keep this').toString('base64');
    const contents = JSON.stringify(edited);
    writeFileSync(file, contents);
    expect(() => writeTemplate(template, file)).toThrow('보존');
    expect(() => cleanTemplate(template, file)).toThrow('보존');
    expect(readFileSync(file, 'utf8')).toBe(contents);
  });

  test('패키징 이후 내용이 추가된 파일은 정리하지 않는다', () => {
    writeTemplate(template, file);
    const contents = readFileSync(file, 'utf8') + '\n';
    writeFileSync(file, contents);
    expect(() => cleanTemplate(template, file)).toThrow('보존');
    expect(readFileSync(file, 'utf8')).toBe(contents);
  });

  test.each([
    'original',
    '{"format":1,"files":{}}',
    '{"format":2,"templates":{"next":{},"admin":{}}}',
  ])('다른 파일을 덮어쓰거나 정리하지 않는다 (%s)', contents => {
    writeFileSync(file, contents);
    expect(() => writeTemplate(template, file)).toThrow('보존');
    expect(() => cleanTemplate(template, file)).toThrow('보존');
    expect(readFileSync(file, 'utf8')).toBe(contents);
  });

  test.each(['symlink', 'hardlink', 'broken'])(
    '링크와 원본을 보존한다 (%s)',
    kind => {
      const source = join(root, 'source');
      const contents = JSON.stringify(template);
      if (kind !== 'broken') writeFileSync(source, contents);
      if (kind === 'hardlink') linkSync(source, file);
      else symlinkSync(source, file);
      const original = lstatSync(file);
      expect(() => writeTemplate(template, file)).toThrow('보존');
      expect(() => cleanTemplate(template, file)).toThrow('보존');
      expect(lstatSync(file).ino).toBe(original.ino);
      if (kind === 'broken') expect(existsSync(source)).toBe(false);
      else expect(readFileSync(source, 'utf8')).toBe(contents);
    }
  );
});
