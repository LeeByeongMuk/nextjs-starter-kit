import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  openSync,
  readSync,
} from 'node:fs';

function invalid() {
  throw new Error('일반 JSON 파일과 파일 크기를 확인하세요.');
}

/** 앱의 설정을 읽는 동안 다른 파일로 교체되거나 내용이 달라지면 중단한다. */
export function readConfig(path, limit) {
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
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return { bytes, data: JSON.parse(text) };
  } finally {
    closeSync(fd);
  }
}
