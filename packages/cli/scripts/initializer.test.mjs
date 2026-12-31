import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { test } from 'node:test';

import { offlineNpm, packInitializer } from './initializer.mjs';

const cli = dirname(import.meta.dirname);
const name = 'create-frontend-kit-preview';
const paths = folder => readdirSync(folder, { recursive: true }).sort();

function compareProjects(local, packed) {
  const expected = paths(local);
  assert.deepEqual(paths(packed), expected);
  for (const file of expected) {
    const source = join(local, file);
    const target = join(packed, file);
    const info = lstatSync(source);
    const history = lstatSync(target);
    assert.equal(history.isDirectory(), info.isDirectory(), file);
    if (info.isDirectory()) continue;
    assert.ok(info.isFile() && history.isFile(), file);
    assert.equal(history.mode & 0o111, info.mode & 0o111, file);
    assert.ok(readFileSync(source).equals(readFileSync(target)), file);
  }
}

test('빈 캐시에서 비공개 패키지를 설치하고 npm create로 독립 앱을 생성한다', async t => {
  const root = mkdtempSync(join(tmpdir(), 'frontend kit npm create '));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const archive = packInitializer(root);
  const runner = join(root, 'runner');
  const home = join(root, 'home');
  const local = join(root, 'local');
  for (const folder of [runner, home, local]) mkdirSync(folder);
  writeFileSync(join(runner, 'package.json'), '{"private":true}');
  const npm = args => offlineNpm(runner, home, args);
  const create = (...args) =>
    npm(['create', '--offline', 'frontend-kit-preview', '--', ...args]);

  await t.test('이전 파일 보존과 패키지 내용, 실행 명령을 검증한다', () => {
    const before = readFileSync(archive);
    assert.throws(() => packInitializer(root), { code: 'EEXIST' });
    assert.ok(readFileSync(archive).equals(before));
    assert.deepEqual(readdirSync(home), []);
    npm([
      'install',
      '--offline',
      '--no-save',
      '--no-package-lock',
      '--ignore-scripts',
      archive,
    ]);
    const installed = join(runner, 'node_modules', name);
    const metadata = JSON.parse(readFileSync(join(installed, 'package.json')));
    assert.equal(metadata.private, true);
    assert.equal(metadata.name, name);
    assert.equal(metadata.scripts, undefined);
    assert.equal(metadata.dependencies, undefined);
    if (process.platform !== 'win32') {
      for (const path of Object.values(metadata.bin)) {
        assert.ok(lstatSync(join(installed, path)).mode & 0o100, path);
      }
    }
    assert.equal(basename(archive), `${name}-${metadata.version}.tgz`);
    const sources = paths(join(cli, 'src'))
      .filter(file => file.endsWith('.mjs') && !file.endsWith('.spec.mjs'))
      .map(file => join('src', file));
    assert.deepEqual(
      paths(installed).filter(
        file => !lstatSync(join(installed, file)).isDirectory()
      ),
      ['package.json', 'template.json', ...sources].sort()
    );
    assert.match(
      create('--help'),
      /npm create --offline frontend-kit-preview -- <경로>/
    );
    assert.match(
      npm(['exec', '--offline', '--', 'frontend-kit', '--help']),
      /frontend-kit create <경로>/
    );
    assert.equal(existsSync(join(runner, 'package-lock.json')), false);
  });

  await t.test(
    '미리 보기, 인자 오류, 경로 충돌에서 기존 파일을 보존한다',
    () => {
      const args = ['draft', '--template', 'next'];
      create(...args, '--dry-run');
      assert.throws(() => create(...args, '--not-an-option'), { status: 1 });
      assert.equal(existsSync(join(runner, 'draft')), false);
      writeFileSync(join(runner, 'draft'), 'keep');
      assert.throws(() => create(...args), { status: 1 });
      assert.equal(readFileSync(join(runner, 'draft'), 'utf8'), 'keep');
    }
  );

  for (const template of ['next', 'admin', 'mobile']) {
    await t.test(
      `${template} 생성 파일과 잠금 설치 계획을 로컬 CLI와 대조한다`,
      () => {
        const project = 'new-' + template;
        const args = [project, '--template', template, '--no-install'];
        execFileSync(
          process.execPath,
          [join(cli, 'src', 'bin.mjs'), 'create', ...args],
          { cwd: local }
        );
        create(...args);
        const target = join(runner, project);
        compareProjects(join(local, project), target);
        offlineNpm(target, home, [
          'ci',
          '--offline',
          '--dry-run',
          '--ignore-scripts',
        ]);
        assert.equal(existsSync(join(target, 'node_modules')), false);
      }
    );
  }
});
