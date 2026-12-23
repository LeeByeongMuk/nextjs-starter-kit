import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

describe('로컬 환경 설정', () => {
  let directory: string;
  const file = (name: string) => join(directory, name);
  const appFile = (name: string) => join(directory, 'apps/playground', name);
  const setup = () =>
    execFileSync(process.execPath, ['scripts/setup.mjs'], {
      cwd: directory,
      env: {
        ...process.env,
        npm_config_offline: 'true',
        npm_config_audit: 'false',
      },
    });

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'starter-setup-'));
    mkdirSync(file('apps/playground'), { recursive: true });
    cpSync('../../scripts/setup.mjs', file('scripts/setup.mjs'));
    writeFileSync(file('package.json'), '{"name":"setup-test","private":true}');
    writeFileSync(
      file('package-lock.json'),
      '{"lockfileVersion":3,"packages":{"":{}}}'
    );
    writeFileSync(file('.env.example'), 'APP_PORT=3000\n');
  });

  afterEach(() => rmSync(directory, { recursive: true, force: true }));

  test('처음에는 예제를 복사하고 재실행하면 변경한 값을 보존한다', () => {
    setup();
    expect(existsSync(file('.env'))).toBe(false);
    expect(readFileSync(appFile('.env'), 'utf8')).toBe('APP_PORT=3000\n');
    writeFileSync(appFile('.env'), 'APP_PORT=3100\n');
    setup();
    expect(readFileSync(appFile('.env'), 'utf8')).toBe('APP_PORT=3100\n');
  });

  test.each(['.env.local', '.env.development', '.env.development.local'])(
    '%s이 있으면 기본 환경 파일을 추가하지 않는다',
    name => {
      writeFileSync(appFile(name), 'APP_PORT=3100\n');
      setup();
      expect(existsSync(appFile('.env'))).toBe(false);
      expect(readFileSync(appFile(name), 'utf8')).toBe('APP_PORT=3100\n');
    }
  );
});
