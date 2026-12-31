import assert from 'node:assert/strict';
import child from 'node:child_process';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { test } from 'node:test';

import { assembleBundle } from './assembleTemplate.mjs';
import { cleanTemplate, writeTemplate } from './templateFile.mjs';

const bundle = assembleBundle();
const bytes = Buffer.from(JSON.stringify(bundle));
const user = Buffer.from('사용자 파일\r\n\0수정 중');

function verify(file, expected) {
  assert.ok(fs.readFileSync(file).equals(expected), `바이트 불일치: ${file}`);
}

function verifyReplacement(file, expected, write) {
  verify(file, expected);
  const before = fs.lstatSync(file, { bigint: true });
  assert.throws(write, /보존/);
  assert.throws(() => cleanTemplate(bundle, file), /보존/);
  assert.equal(fs.lstatSync(file, { bigint: true }).ino, before.ino);
  verify(file, expected);
}

for (const name of ['next', 'admin', 'mobile']) {
  test(`${name} 복사 중단 후 재시도와 파일 교체`, t => {
    const root = fs.mkdtempSync(join(tmpdir(), 'kit-recovery-'));
    const file = join(root, 'template.json');
    t.after(() => {
      t.mock.restoreAll();
      syncBuiltinESMExports();
      fs.rmSync(root, { recursive: true, force: true });
    });

    const path =
      name === 'mobile' ? 'src/shared/assets/icon.png' : 'package-lock.json';
    const content = bundle.templates[name].files[path];
    const start = bytes.indexOf(content);
    assert.ok(start > 0);
    const prefix = bytes.subarray(0, start + Math.floor(content.length / 2));
    const hook = new URL('./fixtures/interruptCopy.mjs', import.meta.url);
    hook.searchParams.set('limit', prefix.length);
    let mode = 'stop';

    // 시스템이 디렉터리의 하드 링크를 거절할 때 반환하는 오류를 그대로 전달한다.
    const { linkSync } = fs;
    const link = t.mock.method(fs, 'linkSync', (from, to) => {
      assert.equal(to, file);
      linkSync(dirname(from), to);
    });
    const { execFileSync } = child;
    t.mock.method(child, 'execFileSync', (program, args, options) => {
      if (!mode || args[1] !== '--copy-exclusive')
        return execFileSync(program, args, options);
      hook.searchParams.set('mode', mode);
      return execFileSync(program, ['--import', hook.href, ...args], {
        ...options,
        stdio: 'pipe',
      });
    });
    const warnings = t.mock.method(console, 'warn', () => {});
    syncBuiltinESMExports();

    const write = () => writeTemplate(bundle, file);
    assert.throws(write, { status: 77 });
    verify(file, prefix);
    mode = undefined;
    write();
    verify(file, bytes);
    assert.equal(warnings.mock.callCount(), 1);
    const saved = warnings.mock.calls[0].arguments[0].split(': ').at(-1);
    assert.equal(dirname(dirname(saved)), root);
    verify(saved, prefix);
    verify(join(dirname(saved), 'source.json'), bytes);
    cleanTemplate(bundle, file);

    mode = 'replace';
    fs.writeFileSync(file + '.user', user, { flag: 'wx' });
    assert.throws(write, { status: 1 });
    mode = undefined;
    verifyReplacement(file, user, write);
    fs.renameSync(file, file + '.replacement');

    // 복사 기록이 남아 있어도 다른 파일에 같은 바이트를 저장하면 복구하지 않는다.
    mode = 'stop';
    assert.throws(write, { status: 77 });
    fs.renameSync(file, file + '.interrupted');
    fs.writeFileSync(file, prefix, { flag: 'wx' });
    mode = undefined;
    verifyReplacement(file, prefix, write);
    verify(file + '.interrupted', prefix);
    verify(file + '.replacement', user);
    verify(saved, prefix);
    verify(file + '.original', prefix);
    assert.equal(link.mock.callCount(), 4);
    const code = link.mock.calls[0].error.code;
    t.diagnostic(
      `${process.platform} ${name} ${code}, ${prefix.length}/${bytes.length} bytes, 사용자 파일 덮어쓰기 0건, 복구 위치 ${relative(root, saved)}`
    );
  });
}
