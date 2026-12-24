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
import { dirname, join } from 'node:path';

const output = join(import.meta.dirname, '../template.json');
const preserve = '현재 조립 결과와 다른 template.json을 보존합니다.';

function stageName(stat) {
  return `ready-${stat.ino}.json`;
}

function receiptName(stat) {
  return `copy-${stat.ino}-${stat.birthtimeNs}.json`;
}

// 중단된 실행이 남긴 원본만 확인한다. 무관한 디렉터리나 링크는 건드리지 않는다.
function hasStage(parent, name, matches) {
  return readdirSync(parent, { withFileTypes: true }).some(entry => {
    if (!entry.isDirectory() || !/^\.pack-[a-zA-Z0-9]{6}$/.test(entry.name))
      return false;
    const file = join(parent, entry.name, name);
    try {
      const stat = lstatSync(file, { bigint: true, throwIfNoEntry: false });
      return stat?.isFile() && matches(stat, file);
    } catch (error) {
      if (['ENOENT', 'ENOTDIR', 'EACCES', 'EPERM'].includes(error.code))
        return false;
      throw error;
    }
  });
}

function matches(file, expected, parent) {
  const stat = lstatSync(file, { bigint: true });
  if (!stat.isFile()) return false;
  const linkedToStage =
    stat.nlink === 2n &&
    hasStage(
      parent,
      stageName(stat),
      staged => staged.dev === stat.dev && staged.ino === stat.ino
    );
  if (stat.nlink !== 1n && !linkedToStage) return false;
  return expected.some(
    bytes =>
      stat.size === BigInt(bytes.length) && readFileSync(file).equals(bytes)
  );
}

function interruptedCopy(file, bytes) {
  const stat = lstatSync(file, { bigint: true });
  return (
    stat.isFile() &&
    stat.nlink === 1n &&
    stat.size < BigInt(bytes.length) &&
    hasStage(
      dirname(file),
      receiptName(stat),
      (receipt, source) =>
        receipt.nlink === 1n &&
        receipt.size === BigInt(bytes.length) &&
        readFileSync(source).equals(bytes)
    ) &&
    readFileSync(file).equals(bytes.subarray(0, Number(stat.size)))
  );
}

function removeGenerated(file, expected, retry = false) {
  if (!lstatSync(file, { throwIfNoEntry: false })) return;
  const parent = dirname(file);
  const complete = matches(file, expected, parent);
  if (!complete && !(retry && interruptedCopy(file, expected[0])))
    throw new Error(preserve);

  // 첫 검사 후 경로가 바뀌어도 실제로 옮긴 파일만 다시 확인해 삭제한다.
  const directory = mkdtempSync(join(dirname(file), '.pack-'));
  const saved = join(directory, 'template.json');
  try {
    renameSync(file, saved);
    // 부분 복사본은 사용자의 편집과 구별할 수 없으므로 삭제하지 않는다.
    if (!complete) {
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

// 하드 링크가 없을 때도 검사 후 새로 생긴 파일은 덮어쓰지 않는다.
function copyExclusive(staged, file, bytes) {
  const fd = openSync(file, 'wx');
  try {
    const receipt = join(
      dirname(staged),
      receiptName(fstatSync(fd, { bigint: true }))
    );
    // 쓰기를 시작하기 전에 완성본에 대상의 식별자를 붙인다.
    renameSync(staged, receipt);
    writeFileSync(fd, bytes);
    unlinkSync(receipt);
  } finally {
    closeSync(fd);
  }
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
      copyExclusive(staged, file, bytes);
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
