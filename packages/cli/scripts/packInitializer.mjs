import { packInitializer } from './initializer.mjs';

const [output, ...extra] = process.argv.slice(2);
try {
  if (extra.length || output?.startsWith('-'))
    throw new Error('사용법: npm run pack:initializer -- [기존 출력 폴더]');
  const archive = packInitializer(output ?? process.cwd());
  process.stdout.write(`비공개 초기화 패키지를 만들었습니다.\n${archive}\n`);
} catch (error) {
  const message =
    error.code === 'EEXIST'
      ? '같은 이름의 파일이 있습니다. 다른 출력 폴더를 지정하세요.'
      : error.message;
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
}
