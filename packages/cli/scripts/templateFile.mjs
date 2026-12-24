import {
  linkSync,
  lstatSync,
  mkdtempSync,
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
  return `ready-${stat.dev}-${stat.ino}.json`;
}

// 공개 직후 중단되면 완성된 파일과 임시 원본 두 이름만 남는다.
// 다른 하드 링크나 임시 디렉터리를 가리키는 심볼릭 링크는 인정하지 않는다.
function linkedToStage(parent, stat) {
  if (stat.nlink !== 2n) return false;
  return readdirSync(parent, { withFileTypes: true }).some(entry => {
    if (!entry.isDirectory() || !/^\.pack-[a-zA-Z0-9]{6}$/.test(entry.name))
      return false;
    const staged = lstatSync(join(parent, entry.name, stageName(stat)), {
      bigint: true,
      throwIfNoEntry: false,
    });
    return (
      staged?.isFile() && staged.dev === stat.dev && staged.ino === stat.ino
    );
  });
}

function matches(file, expected, parent) {
  const stat = lstatSync(file, { bigint: true });
  return (
    stat.isFile() &&
    (stat.nlink === 1n || linkedToStage(parent, stat)) &&
    expected.some(
      bytes =>
        stat.size === BigInt(bytes.length) && readFileSync(file).equals(bytes)
    )
  );
}

function removeGenerated(file, expected) {
  if (!lstatSync(file, { throwIfNoEntry: false })) return;
  const parent = dirname(file);
  if (!matches(file, expected, parent)) throw new Error(preserve);

  // 첫 검사 후 경로가 바뀌어도 실제로 옮긴 파일만 다시 확인해 삭제한다.
  const directory = mkdtempSync(join(dirname(file), '.pack-'));
  const saved = join(directory, 'template.json');
  try {
    renameSync(file, saved);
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

/** 이번 조립본과 완전히 일치하는 이전 출력만 교체한다. */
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
    removeGenerated(file, expected);
    // 완성된 파일만 한 번에 공개하고 검사 후 새로 생긴 파일은 덮어쓰지 않는다.
    linkSync(staged, file);
  } finally {
    if (lstatSync(staged, { throwIfNoEntry: false })) unlinkSync(staged);
    rmdirSync(directory);
  }
}

/** 패키징 중 바뀐 파일은 사용자에게 남긴다. */
export function cleanTemplate(bundle, file = output) {
  removeGenerated(file, [Buffer.from(JSON.stringify(bundle))]);
}
