import {
  constants,
  copyFileSync,
  linkSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';

const output = join(import.meta.dirname, '../template.json');
const preserve = '현재 조립 결과와 다른 template.json을 보존합니다.';

function matches(file, expected) {
  const stat = lstatSync(file);
  return (
    stat.isFile() &&
    stat.nlink === 1 &&
    expected.some(
      bytes => stat.size === bytes.length && readFileSync(file).equals(bytes)
    )
  );
}

function removeGenerated(file, expected) {
  if (!lstatSync(file, { throwIfNoEntry: false })) return;
  if (!matches(file, expected)) throw new Error(preserve);

  // 첫 검사 후 경로가 바뀌어도 실제로 옮긴 파일만 다시 확인해 삭제한다.
  const directory = mkdtempSync(join(dirname(file), '.pack-'));
  const saved = join(directory, 'template.json');
  try {
    renameSync(file, saved);
    if (!matches(saved, expected)) throw new Error(preserve);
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
  const staged = join(directory, 'template.json');
  try {
    writeFileSync(staged, bytes, { flag: 'wx' });
    removeGenerated(file, expected);
    // 중단 후 재시도할 수 있도록 독립된 파일로 복사하고, 새로 생긴 파일은 덮어쓰지 않는다.
    copyFileSync(staged, file, constants.COPYFILE_EXCL);
  } finally {
    if (lstatSync(staged, { throwIfNoEntry: false })) unlinkSync(staged);
    rmdirSync(directory);
  }
}

/** 패키징 중 바뀐 파일은 사용자에게 남긴다. */
export function cleanTemplate(bundle, file = output) {
  removeGenerated(file, [Buffer.from(JSON.stringify(bundle))]);
}
