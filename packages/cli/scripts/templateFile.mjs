import {
  lstatSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';

const output = join(import.meta.dirname, '../template.json');

function isSnapshot(snapshot, template) {
  if (snapshot?.format !== 1 || !snapshot.files) return false;
  const read = name =>
    JSON.parse(Buffer.from(snapshot.files[name], 'base64').toString('utf8'));
  const manifest = read('package.json');
  const lock = read('package-lock.json');
  return (
    manifest.name === `${template}-app` &&
    manifest.dependencies?.['@frontend-kit/ui'] === 'file:vendor/ui' &&
    lock.name === manifest.name &&
    lock.packages?.['']?.name === manifest.name &&
    read('vendor/ui/package.json').name === '@frontend-kit/ui'
  );
}

function isGenerated(contents) {
  try {
    const bundle = JSON.parse(contents);
    if (bundle.format === 1) return isSnapshot(bundle, 'next');
    return (
      bundle.format === 2 &&
      isSnapshot(bundle.templates?.next, 'next') &&
      isSnapshot(bundle.templates?.admin, 'admin')
    );
  } catch {
    return false;
  }
}

function checkOutput(file) {
  const stat = lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return false;
  if (
    !stat.isFile() ||
    stat.nlink !== 1 ||
    !isGenerated(readFileSync(file, 'utf8'))
  ) {
    throw new Error('CLI가 생성한 파일이 아니므로 template.json을 보존합니다.');
  }
  return true;
}

/** 중단된 패키징의 결과만 완성된 새 파일로 교체한다. */
export function writeTemplate(bundle, file = output) {
  const directory = mkdtempSync(join(dirname(file), '.pack-'));
  try {
    const staged = join(directory, 'template.json');
    writeFileSync(staged, JSON.stringify(bundle), { flag: 'wx' });
    checkOutput(file);
    renameSync(staged, file);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

/** 패키징 도중 다른 파일로 바뀌었다면 삭제하지 않는다. */
export function cleanTemplate(file = output) {
  if (checkOutput(file)) unlinkSync(file);
}
