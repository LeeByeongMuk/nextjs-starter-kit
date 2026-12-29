import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  openSync,
  readSync,
} from 'node:fs';
import { join } from 'node:path';

/** 킷에서 지정한 경로의 폴더와 일반 파일을 확인하며 링크는 따라가지 않는다. */
export function projectFile(target, name) {
  let path = target;
  try {
    for (const segment of name.split('/')) {
      if (!lstatSync(path).isDirectory()) return;
      path = join(path, segment);
    }
    const file = lstatSync(path);
    if (file.isFile() && file.nlink === 1 && file.size) return path;
  } catch {
    return;
  }
}

function invalid() {
  throw new Error('일반 JSON 파일과 파일 크기를 확인하세요.');
}

/** 파일을 읽는 동안 다른 파일로 교체되거나 내용이 달라지면 중단한다. */
export function readBytes(path, limit) {
  const stat = lstatSync(path, { bigint: true });
  if (!stat.isFile() || stat.nlink !== 1n || !stat.size || stat.size > limit)
    invalid();
  const fd = openSync(
    path,
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK
  );
  try {
    const opened = fstatSync(fd, { bigint: true });
    if (
      opened.dev !== stat.dev ||
      opened.ino !== stat.ino ||
      !opened.isFile() ||
      opened.nlink !== 1n ||
      opened.ctimeNs !== stat.ctimeNs
    )
      invalid();
    const bytes = Buffer.alloc(Number(stat.size));
    let offset = 0;
    while (offset < bytes.length) {
      const count = readSync(fd, bytes, offset, bytes.length - offset);
      if (count === 0) invalid();
      offset += count;
    }
    if (fstatSync(fd, { bigint: true }).ctimeNs !== opened.ctimeNs) invalid();
    return bytes;
  } finally {
    closeSync(fd);
  }
}

export function readConfig(path, limit) {
  const bytes = readBytes(path, limit);
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  return { bytes, data: JSON.parse(text) };
}
