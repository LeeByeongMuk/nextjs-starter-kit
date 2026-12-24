import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  closeSync,
  fstatSync,
  linkSync,
  lstatSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
  writeSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';

const output = join(import.meta.dirname, '../template.json');
const stageDirectory = /^\.pack-[a-zA-Z0-9]{6}$/;
const preserve = '현재 조립 결과와 다른 template.json을 보존합니다.';

function stageName(stat) {
  return `ready-${stat.ino}.json`;
}

// 중단된 실행이 남긴 원본만 확인한다. 무관한 디렉터리나 링크는 건드리지 않는다.
function findStage(parent, accepts, matches) {
  for (const entry of readdirSync(parent, { withFileTypes: true })) {
    if (!entry.isDirectory() || !stageDirectory.test(entry.name)) continue;
    const directory = join(parent, entry.name);
    try {
      for (const name of readdirSync(directory)) {
        if (!accepts(name)) continue;
        const file = join(directory, name);
        const stat = lstatSync(file, { bigint: true, throwIfNoEntry: false });
        if (stat?.isFile() && matches(stat, file)) return file;
      }
    } catch (error) {
      if (['ENOENT', 'ENOTDIR', 'EACCES', 'EPERM'].includes(error.code))
        continue;
      throw error;
    }
  }
}

function matches(file, expected, parent) {
  const stat = lstatSync(file, { bigint: true });
  if (!stat.isFile()) return false;
  const linkedToStage =
    stat.nlink === 2n &&
    findStage(
      parent,
      name => name === stageName(stat),
      staged => staged.dev === stat.dev && staged.ino === stat.ino
    );
  if (stat.nlink !== 1n && !linkedToStage) return false;
  return expected.some(
    bytes =>
      stat.size === BigInt(bytes.length) && readFileSync(file).equals(bytes)
  );
}

// 생성 시각이나 파일 번호가 같아도 새 사용자 파일일 수 있다.
// 조립본 끝의 임시 표식과 전용 디렉터리의 원본이 모두 일치해야 복구한다.
const markerSize = 16;

function interruptedCopy(file, bytes, target) {
  const stat = lstatSync(file, { bigint: true });
  if (
    !stat.isFile() ||
    stat.nlink !== 1n ||
    stat.size !== BigInt(bytes.length) ||
    bytes.length <= markerSize
  )
    return false;
  const contents = readFileSync(file);
  const marker = contents.subarray(-markerSize).toString('hex');
  const data = contents.subarray(0, -markerSize);
  // JSON에는 NUL 바이트가 없다. 아직 쓰지 않은 부분은 모두 0이어야 한다.
  const zero = data.indexOf(0);
  const written = zero === -1 ? data.length : zero;
  if (
    !data.subarray(0, written).equals(bytes.subarray(0, written)) ||
    data.subarray(written).some(byte => byte !== 0)
  )
    return false;
  return findStage(
    dirname(target),
    name => name === `copy-${marker}-${basename(target)}`,
    (receipt, source) =>
      receipt.nlink === 1n &&
      receipt.size === BigInt(bytes.length) &&
      readFileSync(source).equals(bytes)
  );
}

function removeGenerated(file, expected, retry = false) {
  if (!lstatSync(file, { throwIfNoEntry: false })) return;
  const parent = dirname(file);
  const complete = matches(file, expected, parent);
  const receipt =
    !complete && retry && interruptedCopy(file, expected[0], file);
  if (!complete && !receipt) throw new Error(preserve);

  // 첫 검사 후 경로가 바뀌어도 실제로 옮긴 파일만 다시 확인해 삭제한다.
  const directory = mkdtempSync(join(dirname(file), '.pack-'));
  const saved = join(directory, 'template.json');
  try {
    renameSync(file, saved);
    // 부분 복사본은 사용자의 편집과 구별할 수 없으므로 삭제하지 않는다.
    if (receipt) {
      if (interruptedCopy(saved, expected[0], file) !== receipt)
        throw new Error(preserve);
      // 같은 복구 기록을 이후에 생성된 파일에 다시 적용하지 않는다.
      renameSync(receipt, join(directory, 'source.json'));
      console.warn(`중단된 파일을 다음 경로에 보존했습니다: ${saved}`);
      return;
    }
    if (!matches(saved, expected, parent)) throw new Error(preserve);
    unlinkSync(saved);
  } catch (error) {
    if (lstatSync(saved, { throwIfNoEntry: false })) {
      try {
        linkSync(saved, file);
        unlinkSync(saved);
      } catch {
        throw new Error(`기존 파일을 다음 경로에 보존했습니다: ${saved}`, {
          cause: error,
        });
      }
    }
    rmdirSync(directory);
    throw error;
  }
  rmdirSync(directory);
}

function writeAt(fd, bytes, offset) {
  let start = 0;
  while (start < bytes.length) {
    const written = writeSync(
      fd,
      bytes,
      start,
      bytes.length - start,
      offset + start
    );
    if (written === 0) throw new Error(preserve);
    start += written;
  }
}

// 인접한 사용자 파일이나 다른 하드 링크를 수정하지 않는다.
function isCurrent(fd, file) {
  const opened = fstatSync(fd, { bigint: true });
  const current = lstatSync(file, { bigint: true, throwIfNoEntry: false });
  return (
    current?.isFile() &&
    current.nlink === 1n &&
    opened.dev === current.dev &&
    opened.ino === current.ino
  );
}

function writeCopy(fd, file, bytes, marker, directory) {
  // 끝부분은 표식 자리로 비워 둔다. 파일을 줄이면 도중에 추가된 데이터도 사라진다.
  if (!isCurrent(fd, file) || fstatSync(fd).size !== 0)
    throw new Error(preserve);
  const end = bytes.length - marker.length;
  const expected = Buffer.alloc(bytes.length);
  marker.copy(expected, end);
  try {
    writeAt(fd, marker, end);
  } catch (error) {
    // 공간 부족으로 첫 쓰기가 실패한 경우에도 사용자가 만든 파일은 옮기지 않는다.
    if (isCurrent(fd, file)) {
      const partial = readFileSync(file);
      if (
        (!partial.length || partial.length > end) &&
        partial.equals(expected.subarray(0, partial.length))
      ) {
        const saved = join(directory, 'partial.json');
        renameSync(file, saved);
        console.warn(`중단된 파일을 다음 경로에 보존했습니다: ${saved}`);
      }
    }
    throw error;
  }
  if (!isCurrent(fd, file) || !readFileSync(file).equals(expected))
    throw new Error(preserve);
  writeAt(fd, bytes.subarray(0, end), 0);
  bytes.copy(expected, 0, 0, end);
  if (!isCurrent(fd, file) || !readFileSync(file).equals(expected))
    throw new Error(preserve);
  writeAt(fd, bytes.subarray(end), end);
}

// 하드 링크가 없는 볼륨에서는 패키징 프로세스와 복사 수명을 분리한다.
// 부모가 멈춰도 대상 생성과 기록을 마치고 생성 시각만으로 소유권을 추측하지 않는다.
function copyExclusive(staged, file, id) {
  const directory = dirname(staged);
  const stat = lstatSync(staged, { bigint: true });
  if (
    dirname(directory) !== dirname(file) ||
    !stageDirectory.test(basename(directory)) ||
    !lstatSync(directory).isDirectory() ||
    !stat.isFile() ||
    stat.nlink !== 1n ||
    !/^ready--?\d+\.json$/.test(basename(staged)) ||
    id !== String(stat.ino)
  )
    throw new Error(preserve);
  const bytes = readFileSync(staged);
  if (bytes.length <= markerSize) throw new Error(preserve);
  const marker = randomBytes(markerSize);
  const receipt = join(
    directory,
    `copy-${marker.toString('hex')}-${basename(file)}`
  );
  renameSync(staged, receipt);
  let fd;
  try {
    fd = openSync(file, 'wx');
    writeCopy(fd, file, bytes, marker, directory);
    unlinkSync(receipt);
  } finally {
    if (fd === undefined) unlinkSync(receipt);
    else closeSync(fd);
  }
}

if (import.meta.main && process.argv[2] === '--copy-exclusive') {
  copyExclusive(process.argv[3], process.argv[4], process.argv[5]);
}

/** 이번 조립본을 기록한다. 중단된 복사본은 별도로 보존한다. */
export function writeTemplate(bundle, file = output) {
  const bytes = Buffer.from(JSON.stringify(bundle));
  const expected = [bytes];
  if (bundle.format === 2) {
    expected.push(Buffer.from(JSON.stringify(bundle.templates.next)));
  }
  const directory = mkdtempSync(join(dirname(file), '.pack-'));
  let staged = join(directory, 'template.json');
  try {
    writeFileSync(staged, bytes, { flag: 'wx' });
    const ready = join(
      directory,
      stageName(lstatSync(staged, { bigint: true }))
    );
    renameSync(staged, ready);
    staged = ready;
    removeGenerated(file, expected, true);
    try {
      linkSync(staged, file);
    } catch (error) {
      if (
        ![
          'ENOTSUP',
          'EOPNOTSUPP',
          'ENOSYS',
          'EPERM',
          'EXDEV',
          'EMLINK',
        ].includes(error.code)
      )
        throw error;
      execFileSync(process.execPath, [
        import.meta.filename,
        '--copy-exclusive',
        staged,
        file,
        // 임시 파일의 이름을 바꾼 뒤에 다시 읽은 번호로 대조한다.
        String(lstatSync(staged, { bigint: true }).ino),
      ]);
      if (!matches(file, [bytes], dirname(file))) throw new Error(preserve);
    }
  } finally {
    if (lstatSync(staged, { throwIfNoEntry: false })) unlinkSync(staged);
    // 복사가 중단되면 다음 실행에서 대조할 완성본을 남긴다.
    if (readdirSync(directory).length === 0) rmdirSync(directory);
  }
}

/** 패키징 중 바뀐 파일은 사용자에게 남긴다. */
export function cleanTemplate(bundle, file = output) {
  removeGenerated(file, [Buffer.from(JSON.stringify(bundle))]);
}
