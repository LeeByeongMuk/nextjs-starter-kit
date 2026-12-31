import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';

import { installPackages } from './environment.mjs';
import { Cancelled, terminal } from './terminal.mjs';

test.each(['\x1b', '\x03'])(
  '텍스트 입력 취소 후 원래 터미널 상태를 복원한다 (%s)',
  async key => {
    const input = new PassThrough();
    input.isRaw = true;
    input.setRawMode = value => {
      input.isRaw = value;
    };
    const line = terminal(input, new PassThrough()).text('폴더', '..');
    input.write('example');
    input.write(key);
    await expect(line).rejects.toThrow(Cancelled);
    expect(input.listenerCount('keypress')).toBe(0);
    expect(input.isRaw).toBe(true);
    input.destroy();
  }
);

test('상위 워크스페이스의 설치 폴더와 잠금 파일을 사용하지 않는다', () => {
  const root = mkdtempSync(join(tmpdir(), 'frontend-kit-child-'));
  const target = join(root, 'apps/project');
  const marker = join(root, 'node_modules/keep');
  const offline = process.env.npm_config_offline;
  try {
    mkdirSync(target, { recursive: true });
    mkdirSync(join(root, 'node_modules'));
    writeFileSync(marker, 'keep');
    writeFileSync(
      join(root, 'package.json'),
      JSON.stringify({ name: 'outer', private: true, workspaces: ['apps/*'] })
    );
    const app = { name: 'project', version: '1.0.0', private: true };
    writeFileSync(join(target, 'package.json'), JSON.stringify(app));
    writeFileSync(
      join(target, 'package-lock.json'),
      JSON.stringify({
        ...app,
        lockfileVersion: 3,
        requires: true,
        packages: { '': app },
      })
    );
    process.env.npm_config_offline = 'true';
    installPackages(target);
    expect(readFileSync(marker, 'utf8')).toBe('keep');
  } finally {
    if (offline === undefined) delete process.env.npm_config_offline;
    else process.env.npm_config_offline = offline;
    rmSync(root, { recursive: true, force: true });
  }
}, 15000);
