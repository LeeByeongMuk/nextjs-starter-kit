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
  renameSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';

const output = join(import.meta.dirname, '../template.json');
const stageDirectory = /^\.pack-[a-zA-Z0-9]{6}$/;
const preserve = '현재 조립 결과와 다른 template.json을 보존합니다.';

function stageName(stat) {
  return `ready-${stat.ino}.json`;
}

function receiptName(stat, target) {
  return `copy-${stat.ino}-${stat.birthtimeNs}-${basename(target)}`;
}

// exFAT에서 첫 쓰기로 번호가 바뀌거나 생성 시각 대신 변경 시각이 보고될 수 있다.
function identifiesCopy(name, stat, target) {
  const match = /^copy-(-?\d+)-(\d+)-(.+)$/u.exec(name);
  if (!match || match[3] !== basename(target)) return false;
  return (
    (stat.ino > 0n && BigInt(match[1]) === stat.ino) ||
    (stat.birthtimeNs > 0n && BigInt(match[2]) === stat.birthtimeNs)
  );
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

function interruptedCopy(file, bytes, target) {
  const stat = lstatSync(file, { bigint: true });
  if (!stat.isFile() || stat.nlink !== 1n || stat.size >= BigInt(bytes.length))
    return false;
  const parent = dirname(target);
  const sourceMatches = (receipt, source) =>
    receipt.nlink === 1n &&
    receipt.size === BigInt(bytes.length) &&
    readFileSync(source).equals(bytes);
  const receipt = findStage(
    parent,
    name => identifiesCopy(name, stat, target),
    sourceMatches
  );
  if (!receipt) return false;
  return (
    readFileSync(file).equals(bytes.subarray(0, Number(stat.size))) && receipt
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
  const fd = openSync(file, 'wx');
  try {
    const receipt = join(
      dirname(staged),
      receiptName(fstatSync(fd, { bigint: true }), file)
    );
    renameSync(staged, receipt);
    writeFileSync(fd, bytes);
    unlinkSync(receipt);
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
