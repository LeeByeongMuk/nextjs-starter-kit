import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { diagnostics } from './environment.mjs';

const ios = {
  template: 'mobile',
  options: { platforms: ['ios'], delivery: ['xcode'], eas: [] },
};

test.each([
  ['setup', '초기 설정'],
  ['sdk', 'iOS SDK'],
])('설치된 Xcode의 준비 상태를 구분한다 (%s)', (status, hint) => {
  const lines = diagnostics(ios, {
    node: '26.13.1',
    npm: '11.20.0',
    has: () => true,
    xcode: () => status,
    xcodeInstalled: () => true,
  });
  expect(lines).not.toContain('✓ Xcode');
  expect(lines.find(line => line.startsWith('! Xcode'))).toContain(hint);
});

if (process.platform === 'darwin') {
  test('선택한 Xcode에서 초기 설정 상태만 조회하고 도구 출력을 숨긴다', () => {
    const root = mkdtempSync(join(tmpdir(), 'frontend-kit-xcode-'));
    const previous = process.env.DEVELOPER_DIR;
    try {
      const app = join(root, 'Test Xcode.app');
      const developer = join(app, 'Contents/Developer');
      const bin = join(developer, 'usr/bin');
      const script = join(bin, 'xcodebuild');
      const log = join(bin, 'called');
      mkdirSync(bin, { recursive: true });
      writeFileSync(
        script,
        `#!/bin/sh
cd "$(dirname "$0")" || exit 1
touch called
[ "$#" -eq 1 ] && [ "$1" = -checkFirstLaunchStatus ] || exit 1
echo "private details" >&2
[ -f ready ] || exit 69
`,
        { mode: 0o755 }
      );
      process.env.DEVELOPER_DIR = app + '/';
      expect(diagnostics(ios).join('\n')).toContain('iOS SDK');
      expect(existsSync(log)).toBe(false);
      mkdirSync(
        join(
          developer,
          'Platforms/iPhoneOS.platform/Developer/SDKs/iPhoneOS.sdk'
        ),
        { recursive: true }
      );
      diagnostics({
        template: 'mobile',
        options: { ...ios.options, delivery: ['eas'], eas: ['cloud'] },
      });
      expect(existsSync(log)).toBe(false);
      const pending = diagnostics(ios).join('\n');
      expect(existsSync(log)).toBe(true);
      expect(pending).toContain('초기 설정');
      expect(pending).not.toContain('private details');
      process.env.DEVELOPER_DIR = developer;
      writeFileSync(join(bin, 'ready'), '');
      expect(diagnostics(ios)).toContain('✓ Xcode');
    } finally {
      if (previous === undefined) delete process.env.DEVELOPER_DIR;
      else process.env.DEVELOPER_DIR = previous;
      rmSync(root, { recursive: true, force: true });
    }
  });
}
