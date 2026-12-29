import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { writeChanges } from './writeChanges.mjs';

let root;
const at = path => join(root, path);
const before = Buffer.from('기존 내용\r\n');
const after = Buffer.from([0, 255, 128, 10]);
const add = path => ({ path, before: null, after });
const edit = path => ({ path, before, after });
const entries = () => fs.readdirSync(root).sort();

beforeEach(() => {
  root = fs.mkdtempSync(join(tmpdir(), 'kit-changes-'));
  fs.writeFileSync(at('app'), before);
});

afterEach(() => {
  import.meta.jest.restoreAllMocks();
  fs.rmSync(root, { recursive: true, force: true });
});

function onPublish(path, action) {
  const link = fs.linkSync;
  const hook = import.meta.jest
    .spyOn(fs, 'linkSync')
    .mockImplementation((from, to) => {
      if (to === at(path)) {
        hook.mockRestore();
        action(to);
      }
      link(from, to);
    });
}

function expectBackup(run) {
  let failure;
  try {
    run();
  } catch (error) {
    failure = error;
  }
  expect(failure?.message).toContain('보관 위치');
  const stage = entries().find(name => name.startsWith('.frontend-kit-'));
  const directory = at(stage);
  const [saved] = fs.readdirSync(directory);
  expect(saved).toBe('app.original');
  expect(fs.readFileSync(join(directory, saved))).toEqual(before);
  expect(failure.message).toContain(join(directory, saved));
}

test('미리보기는 쓰지 않고 적용하면 원본 권한과 새 파일의 바이트를 보존한다', () => {
  fs.chmodSync(at('app'), 0o751);
  const original = fs.statSync(at('app'));
  const changes = [edit('app'), add('src/views/a.ts'), add('src/views/b.ts')];
  const stage = import.meta.jest.spyOn(fs, 'mkdtempSync');
  expect(writeChanges(root, changes, { dryRun: true })).toEqual([
    { path: 'app', action: 'update' },
    { path: 'src/views/a.ts', action: 'create' },
    { path: 'src/views/b.ts', action: 'create' },
  ]);
  expect(stage).not.toHaveBeenCalled();
  expect(fs.readFileSync(at('app'))).toEqual(before);
  expect(entries()).toEqual(['app']);
  writeChanges(root, changes);
  expect(entries()).toEqual(['app', 'src']);
  expect(fs.statSync(at('app')).mode).toBe(original.mode);
  for (const { path } of changes) {
    expect(fs.readFileSync(at(path))).toEqual(after);
    expect(fs.statSync(at(path)).nlink).toBe(1);
  }
});

test('상대 루트, 없는 앱, 파일과 심볼릭 링크 루트를 거부한다', () => {
  fs.symlinkSync(root, at('alias'), 'junction');
  for (const directory of ['.', at('missing'), at('app'), at('alias')])
    expect(() => writeChanges(directory, [add('new')])).toThrow();
  expect(entries()).toEqual(['alias', 'app']);
});

test.each([
  '',
  '.',
  '..',
  './a',
  'a/../b',
  'a/.',
  '/a',
  'a//b',
  'a/',
  'a\\b',
  'C:/a',
  'a:b',
  'a\0b',
  'a ',
  'a.',
  'NUL.txt',
  'x/CON',
  0,
])('올바르지 않은 경로를 거부한다 (%j)', path => {
  expect(() => writeChanges(root, [add(path)])).toThrow(/경로/);
  expect(entries()).toEqual(['app']);
});

test.each([
  [add('a'), add('a')],
  [add('a'), add('A')],
  [add('a'), add('a/b')],
  [add('a/b'), add('a')],
  [add('a/b'), add('A/c')],
  [add('new'), { ...edit('app'), before: '문자열' }],
  [add('new'), { ...add('file'), after: null }],
  [add('new'), edit('missing')],
  [add('new'), { ...edit('app'), before: after }],
  [add('new'), add('app')],
  [add('new'), add('app/file')],
])('목록 전체의 충돌과 사전 상태를 쓰기 전에 확인한다 (%#)', (one, two) => {
  const stage = import.meta.jest.spyOn(fs, 'mkdtempSync');
  for (const dryRun of [true, false])
    expect(() => writeChanges(root, [one, two], { dryRun })).toThrow();
  expect(stage).not.toHaveBeenCalled();
  expect(entries()).toEqual(['app']);
  expect(fs.readFileSync(at('app'))).toEqual(before);
});

test('경로 중간과 끝의 링크, 끊어진 링크, 하드 링크를 따라가지 않는다', () => {
  fs.mkdirSync(at('folder'));
  fs.symlinkSync(at('folder'), at('alias'), 'junction');
  fs.symlinkSync(at('missing'), at('broken'));
  fs.symlinkSync(at('app'), at('link'));
  fs.linkSync(at('app'), at('hard'));
  for (const change of [
    add('alias/new'),
    add('broken'),
    edit('link'),
    edit('app'),
    edit('hard'),
  ]) {
    expect(() => writeChanges(root, [change])).toThrow();
  }
  expect(fs.readdirSync(at('folder'))).toEqual([]);
  expect(fs.lstatSync(at('broken')).isSymbolicLink()).toBe(true);
  expect(fs.statSync(at('app')).nlink).toBe(2);
  expect(fs.readFileSync(at('app'))).toEqual(before);
});

test('중간 실패 시 생성한 경로만 정리하고 원본을 같은 파일로 복구한다', () => {
  const original = fs.statSync(at('app'));
  fs.mkdirSync(at('src'));
  onPublish('last', () => {
    throw new Error('저장 실패');
  });
  expect(() =>
    writeChanges(root, [add('src/new/page'), edit('app'), add('last')])
  ).toThrow('저장 실패');
  expect(entries()).toEqual(['app', 'src']);
  expect(fs.readdirSync(at('src'))).toEqual([]);
  expect(fs.statSync(at('app')).ino).toBe(original.ino);
  expect(fs.readFileSync(at('app'))).toEqual(before);
});

test('원본을 옮긴 사이 다른 파일이 생기면 동시 저장본과 원본을 모두 남긴다', () => {
  onPublish('app', target =>
    fs.writeFileSync(target, '다른 저장', { flag: 'wx' })
  );
  expectBackup(() => writeChanges(root, [add('src/page'), edit('app')]));
  expect(fs.readFileSync(at('app'), 'utf8')).toBe('다른 저장');
  expect(fs.existsSync(at('src'))).toBe(false);
});

test('뒤의 파일을 쓰는 동안 먼저 적용된 파일의 내용이 바뀌면 보존한다', () => {
  onPublish('last', () => fs.writeFileSync(at('app'), '편집 중'));
  expectBackup(() => writeChanges(root, [edit('app'), add('last')]));
  expect(fs.existsSync(at('last'))).toBe(false);
  expect(fs.readFileSync(at('app'), 'utf8')).toBe('편집 중');
});

test('동일한 바이트로 교체한 파일과 그 부모를 되돌리지 않는다', () => {
  onPublish('last', () => {
    fs.writeFileSync(at('other'), after);
    fs.renameSync(at('other'), at('dir/new'));
    throw new Error('중단');
  });
  expect(() => writeChanges(root, [add('dir/new'), add('last')])).toThrow(
    /복구/
  );
  expect(fs.readFileSync(at('dir/new'))).toEqual(after);
  expect(entries()).toEqual(['app', 'dir']);
});

test('사전 검사 후 상위 폴더가 링크로 바뀌면 새 위치에 쓰지 않는다', () => {
  fs.mkdirSync(at('src'));
  fs.mkdirSync(at('other'));
  onPublish('first', () => {
    fs.renameSync(at('src'), at('moved'));
    fs.symlinkSync(at('other'), at('src'), 'junction');
  });
  expect(() => writeChanges(root, [add('first'), add('src/new')])).toThrow(
    /상위 폴더/
  );
  expect(fs.readdirSync(at('other'))).toEqual([]);
  expect(fs.readdirSync(at('moved'))).toEqual([]);
  expect(fs.existsSync(at('first'))).toBe(false);
});

test('사전 검사 후 원본이 같은 내용의 다른 파일로 바뀌어도 교체하지 않는다', () => {
  fs.writeFileSync(at('other'), before);
  const replacement = fs.statSync(at('other'));
  onPublish('first', () => fs.renameSync(at('other'), at('app')));
  expect(() => writeChanges(root, [add('first'), edit('app')])).toThrow(/변경/);
  expect(entries()).toEqual(['app']);
  expect(fs.statSync(at('app')).ino).toBe(replacement.ino);
});

test('이동 직전에 편집된 원본은 편집한 바이트 그대로 되돌려 놓는다', () => {
  const move = fs.renameSync;
  import.meta.jest.spyOn(fs, 'renameSync').mockImplementation((from, to) => {
    if (from === at('app')) fs.writeFileSync(from, '이동 직전 편집');
    move(from, to);
  });
  expect(() => writeChanges(root, [edit('app')])).toThrow(/변경/);
  expect(entries()).toEqual(['app']);
  expect(fs.readFileSync(at('app'), 'utf8')).toBe('이동 직전 편집');
});

test('링크 생성이 불가능한 파일 시스템에서는 원본을 옮기지 않는다', () => {
  const move = import.meta.jest.spyOn(fs, 'renameSync');
  import.meta.jest.spyOn(fs, 'linkSync').mockImplementation(() => {
    throw new Error('링크 미지원');
  });
  expect(() => writeChanges(root, [edit('app')])).toThrow('링크 미지원');
  expect(move).not.toHaveBeenCalled();
  expect(entries()).toEqual(['app']);
  expect(fs.readFileSync(at('app'))).toEqual(before);
});

test('임시 파일 쓰기 중단 시 부분 파일은 앱에 남지 않는다', () => {
  const write = fs.writeFileSync;
  import.meta.jest
    .spyOn(fs, 'writeFileSync')
    .mockImplementationOnce((fd, bytes) => {
      write(fd, bytes.subarray(0, 2));
      throw new Error('공간 부족');
    });
  expect(() => writeChanges(root, [edit('app')])).toThrow('공간 부족');
  expect(entries()).toEqual(['app']);
  expect(fs.readFileSync(at('app'))).toEqual(before);
});
