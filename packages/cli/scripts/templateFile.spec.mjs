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
    cleanTemplate(file);
    expect(existsSync(file)).toBe(false);
    writeTemplate(template, file);
    cleanTemplate(file);
    expect(existsSync(file)).toBe(false);
  });

  test.each([
    'original',
    '{"format":1,"files":{}}',
    '{"format":2,"templates":{"next":{},"admin":{}}}',
  ])('다른 파일을 덮어쓰거나 정리하지 않는다 (%s)', contents => {
    writeFileSync(file, contents);
    expect(() => writeTemplate(template, file)).toThrow('보존');
    expect(() => cleanTemplate(file)).toThrow('보존');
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
      expect(() => cleanTemplate(file)).toThrow('보존');
      expect(lstatSync(file).ino).toBe(original.ino);
      if (kind === 'broken') expect(existsSync(source)).toBe(false);
      else expect(readFileSync(source, 'utf8')).toBe(contents);
    }
  );
});
