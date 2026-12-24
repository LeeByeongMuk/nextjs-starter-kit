import { spawnSync } from 'node:child_process';
import {
  existsSync,
  linkSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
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
