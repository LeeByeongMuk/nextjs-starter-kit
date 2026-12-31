import { execFileSync } from 'node:child_process';
import {
  closeSync,
  fstatSync,
  linkSync,
  lstatSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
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

// 변경 시각을 생성 시각으로 돌려주는 볼륨도 있다. 빈 파일의 시각은 절대로 생략하지 않는다.
function sameCreation(file, stat, time, fallback) {
  if (time === stat.birthtimeNs) return true;
  if (!stat.size || !time) return false;
  const fd = openSync(file, 'r');
  try {
    const current = fstatSync(fd, { bigint: true });
    return (
      current.dev === stat.dev &&
      current.ino === stat.ino &&
      time <= current.ctimeNs &&
      (current.birthtimeNs <= time ||
        (fallback &&
          current.birthtimeNs === current.ctimeNs &&
          stat.birthtimeNs === stat.ctimeNs))
    );
  } finally {
    closeSync(fd);
  }
}

function interruptedCopy(file, bytes) {
  const stat = lstatSync(file, { bigint: true });
  if (
    !stat.isFile() ||
    stat.nlink !== 1n ||
    stat.ino <= 0n ||
    stat.size >= BigInt(bytes.length)
  )
    return false;
  const receipt = findStage(
    dirname(file),
    name => name.startsWith('copy-'),
    (source, path) => {
      const match = /^copy-(\d+)-(\d+)(c?)-(.+)$/u.exec(basename(path));
      if (
        !match ||
        match[4] !== basename(file) ||
        BigInt(match[1]) !== stat.ino ||
        source.nlink !== 1n ||
        source.size !== BigInt(bytes.length)
      )
        return false;
      const time = BigInt(match[2]);
      // 출력보다 먼저 만든 복구 원본의 시각도 뒤로 움직였는지 확인한다.
      const fallback =
        match[3] === 'c' &&
        source.birthtimeNs === source.ctimeNs &&
        source.birthtimeNs > time;
      return (
        sameCreation(file, stat, time, fallback) &&
        readFileSync(path).equals(bytes)
      );
    }
  );
  if (!receipt) return false;
  const contents = bytes.subarray(0, Number(stat.size));
  if (!readFileSync(file).equals(contents)) return false;
  return { source: receipt, dev: stat.dev, ino: stat.ino, contents };
}

// 이동하면서 번호가 달라지는 볼륨도 있다. 두 핸들을 같은 시점에 비교한다.
function sameFile(fd, path, contents) {
  const stat = lstatSync(path, { bigint: true });
  if (
    !stat.isFile() ||
    stat.nlink !== 1n ||
    stat.size !== BigInt(contents.length)
  )
    return false;
  const other = openSync(path, 'r');
  try {
    const original = fstatSync(fd, { bigint: true });
    const current = fstatSync(other, { bigint: true });
    return (
      original.dev === current.dev &&
      original.ino === current.ino &&
      readFileSync(other).equals(contents)
    );
  } finally {
    closeSync(other);
  }
}

function removeGenerated(file, expected, retry = false) {
  if (!lstatSync(file, { throwIfNoEntry: false })) return;
  const parent = dirname(file);
  const complete = matches(file, expected, parent);
  let receipt;
  if (!complete && retry) {
    for (const bytes of expected) {
      receipt = interruptedCopy(file, bytes);
      if (receipt) break;
    }
  }
  if (!complete && !receipt) throw new Error(preserve);

  // 첫 검사 후 경로가 바뀌어도 실제로 옮긴 파일만 다시 확인해 삭제한다.
  const directory = mkdtempSync(join(dirname(file), '.pack-'));
  const saved = join(directory, 'template.json');
  let handle;
  try {
    if (receipt) {
      handle = openSync(file, 'r');
      const before = fstatSync(handle, { bigint: true });
      if (before.ino !== receipt.ino || before.dev !== receipt.dev)
        throw new Error(preserve);
    }
    renameSync(file, saved);
    // 부분 복사본은 사용자의 편집과 구별할 수 없으므로 삭제하지 않는다.
    if (receipt) {
      if (!sameFile(handle, saved, receipt.contents)) throw new Error(preserve);
      // 같은 복구 기록을 이후에 생성된 파일에 다시 적용하지 않는다.
      renameSync(receipt.source, join(directory, 'source.json'));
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
  } finally {
    if (handle !== undefined) closeSync(handle);
  }
  rmdirSync(directory);
}

function validJSON(contents) {
  try {
    JSON.parse(contents.toString());
    return true;
  } catch {
    return false;
  }
}

// 저장하면서 길이가 줄어든 경우 EOF만으로는 쓰기 전후를 구별할 수 없다.
// 파일 데이터나 경로를 넘기지 않고 열린 핸들의 커서만 확인한다.
function atEnd(fd, size) {
  try {
    if (process.platform === 'linux') {
      const info = readFileSync(`/proc/self/fdinfo/${fd}`, 'utf8');
      return BigInt(/^pos:\s*(\d+)/m.exec(info)[1]) === size;
    }
    if (process.platform === 'darwin') {
      const pos = execFileSync(
        '/usr/bin/perl',
        ['-Te', 'print sysseek(STDIN, 0, 1)'],
        { env: {}, stdio: [fd, 'pipe', 'ignore'], timeout: 2000 }
      );
      return pos.length > 0 && BigInt(pos.toString()) === size;
    }
  } catch {
    return false;
  }
  return false;
}

// 중간에 바뀐 접두부를 길이로만 판별하지 않는다. 정상 JSON을 새로 저장했다면 그대로 둔다.
function checkAppend(fd, file, directory, expected, chunk) {
  const stat = fstatSync(fd, { bigint: true });
  if (
    stat.size < BigInt(chunk.length) ||
    (stat.size > BigInt(expected.length) && stat.size > 64n * 1024n * 1024n)
  )
    throw new Error(preserve);
  const contents = readFileSync(file);
  if (contents.equals(expected)) return;
  const prefix = contents.subarray(0, -chunk.length);
  if (
    stat.size !== BigInt(contents.length) ||
    readSync(fd, Buffer.alloc(1), 0, 1, null) ||
    !contents.subarray(-chunk.length).equals(chunk) ||
    (contents.length <= expected.length && validJSON(contents)) ||
    (contents.length < expected.length &&
      !validJSON(prefix) &&
      !atEnd(fd, stat.size)) ||
    !sameFile(fd, file, contents)
  )
    throw new Error(preserve);
  const saved = join(directory, 'conflict.json');
  renameSync(file, saved);
  console.warn(`동시 저장된 파일을 다음 경로에 보존했습니다: ${saved}`);
  if (sameFile(fd, saved, contents)) {
    writeFileSync(file, prefix, {
      flag: 'ax',
      mode: Number(stat.mode & 0o777n),
    });
  }
  throw new Error(preserve);
}

function preservePartial(fd, file, bytes, directory) {
  // 첫 쓰기에서 공간이 소진된 경우에도 열린 복사본만 별도 보관한다.
  const opened = fstatSync(fd, { bigint: true });
  const current = lstatSync(file, { bigint: true, throwIfNoEntry: false });
  if (
    current?.isFile() &&
    current.nlink === 1n &&
    current.dev === opened.dev &&
    current.ino === opened.ino &&
    current.size < BigInt(bytes.length) &&
    readFileSync(file).equals(bytes.subarray(0, Number(current.size)))
  ) {
    const saved = join(directory, 'partial.json');
    renameSync(file, saved);
    console.warn(`중단된 파일을 다음 경로에 보존했습니다: ${saved}`);
  }
}

function checkedCopyStat(fd, file, bytes, offset) {
  const opened = fstatSync(fd, { bigint: true });
  const stat = lstatSync(file, { bigint: true });
  if (
    !stat.isFile() ||
    stat.nlink !== 1n ||
    stat.dev !== opened.dev ||
    stat.ino !== opened.ino ||
    stat.size !== BigInt(offset) ||
    !readFileSync(file).equals(bytes.subarray(0, offset))
  )
    throw new Error(preserve);
  return stat;
}

function writeCopy(fd, file, bytes, staged) {
  const directory = dirname(staged);
  let source = staged;
  let offset = 0;
  let writing = false;
  try {
    while (true) {
      const stat = checkedCopyStat(fd, file, bytes, offset);
      if (offset === bytes.length) break;

      // exFAT 등에서 실제 파일 번호가 할당된 뒤에만 복구 원본을 등록한다.
      if (stat.ino > 0n) {
        const clock = stat.birthtimeNs === stat.ctimeNs ? 'c' : '';
        const receipt = join(
          directory,
          `copy-${stat.ino}-${stat.birthtimeNs}${clock}-${basename(file)}`
        );
        if (receipt !== source) {
          renameSync(source, receipt);
          source = receipt;
        }
      }
      // 마지막 바이트까지 추가 모드로만 쓴다. 검사 직후의 편집도 덮어쓰지 않는다.
      const length = source === staged && !offset ? 1 : bytes.length - offset;
      writing = true;
      const written = writeSync(fd, bytes, offset, length, null);
      if (!written) throw new Error(preserve);
      writing = false;
      checkAppend(
        fd,
        file,
        directory,
        bytes.subarray(0, offset + written),
        bytes.subarray(offset, offset + written)
      );
      offset += written;
    }
  } catch (error) {
    // 보관이 끝나기 전에 중단되면 다음 실행에서 복사 기록을 다시 사용한다.
    if (writing || (source === staged && error.code))
      preservePartial(fd, file, bytes, directory);
    if (source !== staged && (writing || error.message === preserve))
      unlinkSync(source);
    throw error;
  }
  if (source !== staged) unlinkSync(source);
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
  const fd = openSync(file, 'ax+');
  try {
    writeCopy(fd, file, bytes, staged);
  } finally {
    closeSync(fd);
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
    const { next, admin, mobile } = bundle.templates;
    expected.push(Buffer.from(JSON.stringify(next)));
    if (mobile?.assets && next && admin) {
      const previous = Object.fromEntries(
        Object.entries(bundle.templates).map(([name, { format, files }]) => [
          name,
          { format, files },
        ])
      );
      // 선택 설정이 추가되기 전의 묶음도 원본 파일이 모두 같을 때만 복구한다.
      for (const legacy of [
        previous.next,
        {
          format: 2,
          templates: { next: previous.next, admin: previous.admin },
        },
        { format: 2, templates: previous },
      ])
        expected.push(Buffer.from(JSON.stringify(legacy)));
    }
    if (mobile && admin) {
      expected.push(
        Buffer.from(JSON.stringify({ format: 2, templates: { next, admin } }))
      );
    }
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
          'EISDIR',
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
