import assert from 'node:assert/strict';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';

const [command, source, target] = process.argv.slice(2);
assert.equal(command, '--copy-exclusive');
const options = new URL(import.meta.url).searchParams;
const limit = Number(options.get('limit'));
const original = fs.readFileSync(source);
assert.ok(limit > 0 && limit < original.length);

// 복사 자식 프로세스의 실제 첫 쓰기 직후에만 중단하거나 경로를 교체한다.
const { writeSync } = fs;
fs.writeSync = (fd, bytes, offset, length, position) => {
  if (fd < 3 || !Buffer.isBuffer(bytes) || !bytes.equals(original))
    return writeSync(fd, bytes, offset, length, position);
  assert.equal(offset, 0);
  assert.equal(length, original.length);
  const written = writeSync(fd, bytes, offset, limit, position);
  assert.equal(written, limit);
  if (options.get('mode') === 'stop') process.exit(77);
  fs.renameSync(target, target + '.original');
  fs.writeFileSync(target, fs.readFileSync(target + '.user'), { flag: 'wx' });
  return written;
};
syncBuiltinESMExports();
