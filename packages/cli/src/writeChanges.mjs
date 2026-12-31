import fs from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';

const inspect = path =>
  fs.lstatSync(path, { bigint: true, throwIfNoEntry: false });
const descriptor = fd => fs.fstatSync(fd, { bigint: true });

function same(current, expected) {
  return (
    current?.ino > 0n &&
    current.dev === expected?.dev &&
    current.ino === expected.ino &&
    current.birthtimeNs === expected.birthtimeNs &&
    current.mode === expected.mode
  );
}

function checkDirectory(directory) {
  if (directory.parent) checkDirectory(directory.parent);
  const stat = inspect(directory.path);
  if (!stat?.isDirectory() || !same(stat, directory.stat))
    throw new Error(`상위 폴더를 확인할 수 없습니다. ${directory.path}`);
}

function checkFile(path, bytes, expected, moved = false) {
  const conflict = () =>
    new Error(`파일 상태나 내용이 변경되었습니다. ${path}`);
  const stat = inspect(path);
  if (
    !stat?.isFile() ||
    stat.nlink !== 1n ||
    !same(stat, expected) ||
    stat.mtimeNs !== expected.mtimeNs ||
    (!moved && stat.ctimeNs !== expected.ctimeNs) ||
    stat.size !== BigInt(bytes.length)
  )
    throw conflict();
  const fd = fs.openSync(
    path,
    fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK
  );
  try {
    const current = descriptor(fd);
    if (
      !same(current, stat) ||
      current.ctimeNs !== stat.ctimeNs ||
      !fs.readFileSync(fd).equals(bytes) ||
      descriptor(fd).ctimeNs !== stat.ctimeNs
    )
      throw conflict();
    return stat;
  } finally {
    fs.closeSync(fd);
  }
}

function missing(path, stat) {
  if (stat) throw new Error(`이미 사용 중인 경로입니다. ${path}`);
}

function segments(path) {
  if (typeof path !== 'string' || !path.isWellFormed())
    throw new Error('파일 경로는 유효한 문자열이어야 합니다.');
  const parts = path.split('/');
  if (
    parts.some(
      part =>
        !part ||
        /[\\:*?"<>|]|\p{Cc}|[ .]$/u.test(part) ||
        /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(part)
    )
  )
    throw new Error(`잘못된 파일 경로입니다. ${path}`);
  return parts;
}

function plan(root, changes) {
  if (!isAbsolute(root) || !Array.isArray(changes))
    throw new Error('앱의 절대 경로와 변경 목록이 필요합니다.');
  const app = { path: resolve(root), stat: inspect(resolve(root)) };
  checkDirectory(app);
  const paths = new Map();
  const directories = [];
  const files = [];
  for (const { path, before, after } of changes) {
    if (
      (before !== null && !Buffer.isBuffer(before)) ||
      !Buffer.isBuffer(after)
    )
      throw new Error(`변경할 파일의 바이트를 확인해 주세요. ${path}`);
    const parts = segments(path);
    let parent = app;
    for (const [index, part] of parts.entries()) {
      const target = join(parent.path, part);
      const key = target.normalize().toLowerCase();
      const prior = paths.get(key);
      const file = index === parts.length - 1;
      if (prior) {
        if (file || prior.file || prior.path !== target)
          throw new Error(`변경 경로가 중복되거나 충돌합니다. ${path}`);
        parent = prior;
        continue;
      }
      if (parent.stat) checkDirectory(parent);
      const stat = parent.stat && inspect(target);
      const entry = { path: target, parent, stat, file };
      paths.set(key, entry);
      if (!file) {
        if (stat) checkDirectory(entry);
        else directories.push(entry);
        parent = entry;
      } else {
        if (before === null) missing(target, stat);
        else checkFile(target, before, stat);
        if (!before?.equals(after))
          files.push({
            ...entry,
            relative: path,
            before,
            after,
            backup: encodeURIComponent(path),
          });
      }
    }
  }
  return { app, directories, files };
}

function move(file, stage, name) {
  const saved = join(stage.path, name);
  checkDirectory(stage);
  missing(saved, inspect(saved));
  checkDirectory(file.parent);
  fs.renameSync(file.path, saved);
  return saved;
}

// rename은 동시 생성된 대상도 덮어쓴다. 완성한 파일만 빈 경로에 연결한다.
function publish(source, file, stage) {
  checkDirectory(stage);
  const stat = inspect(source);
  checkDirectory(file.parent);
  fs.linkSync(source, file.path);
  checkDirectory(file.parent);
  checkDirectory(stage);
  if (!same(inspect(file.path), stat) || !same(inspect(source), stat))
    throw new Error(`저장하는 동안 파일이 바뀌었습니다. ${file.path}`);
  fs.unlinkSync(source);
}

function install(file, index, stage) {
  checkDirectory(stage);
  const temporary = join(stage.path, `${index}.new`);
  const fd = fs.openSync(temporary, 'wx');
  try {
    fs.writeFileSync(fd, file.after);
    if (file.stat) fs.fchmodSync(fd, Number(file.stat.mode & 0o777n));
    const written = descriptor(fd);
    checkFile(temporary, file.after, written);
    if (file.stat) {
      // 하드 링크 미지원 볼륨에서는 원본을 옮기기 전에 중단한다.
      const probe = join(stage.path, 'probe');
      fs.linkSync(temporary, probe);
      fs.unlinkSync(probe);
      checkDirectory(file.parent);
      checkFile(file.path, file.before, file.stat);
      file.saved = move(file, stage, `${file.backup}.original`);
      checkDirectory(stage);
      file.original = checkFile(file.saved, file.before, file.stat, true);
    }
    publish(temporary, file, stage);
    file.output = descriptor(fd);
    checkDirectory(file.parent);
    checkFile(file.path, file.after, file.output);
  } finally {
    try {
      checkDirectory(stage);
      const stat = descriptor(fd);
      if (same(inspect(temporary), stat)) {
        checkFile(temporary, file.after.subarray(0, Number(stat.size)), stat);
        fs.unlinkSync(temporary);
      }
    } finally {
      fs.closeSync(fd);
    }
  }
}

function undo(file, stage, index) {
  if (file.output) {
    checkDirectory(file.parent);
    checkFile(file.path, file.after, file.output);
    const removed = move(file, stage, `${index}.undo`);
    try {
      checkDirectory(stage);
      checkFile(removed, file.after, file.output, true);
    } catch (error) {
      publish(removed, file, stage);
      throw error;
    }
    fs.unlinkSync(removed);
  }
  if (file.saved) publish(file.saved, file, stage);
}

function rollback(files, created, stage) {
  const failures = [];
  for (const [index, file] of files.reverse().entries()) {
    try {
      undo(file, stage, index);
    } catch {
      failures.push(file.saved ? `${file.path} → ${file.saved}` : file.path);
    }
  }
  for (const directory of created.reverse()) {
    try {
      checkDirectory(directory);
      fs.rmdirSync(directory.path);
    } catch {
      failures.push(directory.path);
    }
  }
  return failures;
}

/** 전체 변경을 먼저 검사하고, 중단되면 이번 실행이 쓴 파일만 되돌린다. */
export function writeChanges(root, changes, { dryRun = false } = {}) {
  const { app, directories, files } = plan(root, changes);
  if (dryRun)
    return files.map(({ relative, before }) => ({
      path: relative,
      action: before === null ? 'create' : 'update',
    }));
  if (!files.length) return;
  checkDirectory(app);
  const path = fs.mkdtempSync(join(app.path, '.frontend-kit-'));
  const stage = { path, parent: app, stat: inspect(path) };
  const created = [];
  try {
    for (const directory of directories) {
      checkDirectory(directory.parent);
      fs.mkdirSync(directory.path);
      directory.stat = inspect(directory.path);
      checkDirectory(directory);
      created.push(directory);
    }
    files.forEach((file, index) => install(file, index, stage));
    for (const file of files) {
      checkDirectory(file.parent);
      checkFile(file.path, file.after, file.output);
      checkDirectory(stage);
      if (file.saved) checkFile(file.saved, file.before, file.original);
    }
  } catch (error) {
    const failures = rollback(files, created, stage);
    try {
      checkDirectory(stage);
      fs.rmdirSync(path);
    } catch {
      failures.push(path);
    }
    const detail = failures.length
      ? ` 복구하지 못한 경로와 보관 위치: ${failures.join(', ')}`
      : '';
    throw new Error(`파일 적용에 실패했습니다. ${error.message}${detail}`, {
      cause: error,
    });
  }
  try {
    for (const file of files) {
      if (!file.saved) continue;
      checkDirectory(stage);
      checkFile(file.saved, file.before, file.original);
      fs.unlinkSync(file.saved);
    }
    fs.rmdirSync(path);
  } catch (error) {
    throw new Error(
      `변경을 적용했지만 원본을 정리하지 못했습니다. 보관 위치: ${path}`,
      { cause: error }
    );
  }
}
