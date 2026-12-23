import { execFileSync } from 'node:child_process';
import {
  appendFileSync,
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const appRequire = createRequire(resolve(process.cwd(), 'package.json'));

describe('Toast UI 설치 패치의 검증 경계', () => {
  let directory: string;
  const distributions = [
    'dist/esm/index.js',
    'dist/esm/indexViewer.js',
    'dist/toastui-editor.js',
    'dist/toastui-editor-viewer.js',
  ];
  const run = (...args: string[]) =>
    execFileSync(process.execPath, ['scripts/patch-toast-ui.mjs', ...args], {
      cwd: directory,
      stdio: 'pipe',
    });
  const editorPath = (file: string) =>
    join(directory, 'node_modules/@toast-ui/editor', file);

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'toast-ui-security-'));
    cpSync(
      'scripts/patch-toast-ui.mjs',
      join(directory, 'scripts/patch-toast-ui.mjs')
    );
    cpSync('package.json', join(directory, 'package.json'));
    for (const dependency of [
      '@toast-ui/editor',
      '@toast-ui/react-editor',
      'dompurify',
    ]) {
      const source = resolve(dirname(appRequire.resolve(dependency)), '..');
      cpSync(source, join(directory, 'node_modules', dependency), {
        recursive: true,
      });
    }
  });

  afterEach(() => rmSync(directory, { recursive: true, force: true }));

  test('재실행해도 적용된 배포물은 변하지 않는다', () => {
    const before = distributions.map(file => readFileSync(editorPath(file)));
    run();
    run('--check');
    expect(distributions.map(file => readFileSync(editorPath(file)))).toEqual(
      before
    );
  });

  test.each(distributions)('예상하지 못한 배포물은 거부한다: %s', file => {
    appendFileSync(editorPath(file), '\n');
    expect(() => run()).toThrow('Toast UI 배포물이 변경되었습니다');
    expect(() => run('--check')).toThrow('Toast UI 배포물이 변경되었습니다');
  });

  test('React Editor가 다른 중첩 에디터를 해석하면 거부한다', () => {
    cpSync(
      editorPath(''),
      join(
        directory,
        'node_modules/@toast-ui/react-editor/node_modules/@toast-ui/editor'
      ),
      { recursive: true }
    );
    expect(() => run('--check')).toThrow('서로 다른 Toast UI 배포물');
  });

  test('package.json과 다른 버전의 DOMPurify가 설치되면 거부한다', () => {
    const path = join(directory, 'package.json');
    const manifest = JSON.parse(readFileSync(path, 'utf8'));
    manifest.dependencies.dompurify = '0.0.0';
    writeFileSync(path, JSON.stringify(manifest));

    expect(() => run()).toThrow('DOMPurify 0.0.0 대신');
    expect(() => run('--check')).toThrow('DOMPurify 0.0.0 대신');
  });

  test.each([
    ['앱', 'purify.es.mjs'],
    ['앱', 'purify.cjs.js'],
    ['에디터', 'purify.es.mjs'],
    ['에디터', 'purify.cjs.js'],
  ])('%s에서 사용하는 DOMPurify 변경을 거부한다: %s', (consumer, file) => {
    const root = join(directory, 'node_modules/dompurify');
    const nested = editorPath('node_modules/dompurify');
    cpSync(root, nested, { recursive: true });
    run('--check');
    appendFileSync(join(consumer === '앱' ? root : nested, 'dist', file), '\n');
    expect(() => run()).toThrow('DOMPurify 배포물이 변경되었습니다');
    expect(() => run('--check')).toThrow('DOMPurify 배포물이 변경되었습니다');
  });
});
