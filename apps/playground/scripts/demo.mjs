import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

let port;
try {
  const { values } = parseArgs({
    options: { port: { type: 'string', short: 'p', default: '3000' } },
  });
  port = values.port;
} catch {
  console.error('사용법: npm run demo -- --port 3100');
  process.exit(1);
}
if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535) {
  console.error('데모 포트는 1부터 65535 사이의 정수로 지정하세요.');
  process.exit(1);
}

process.env.NODE_ENV = 'development';
const { createDemoApp } = await import('../src/shared/api/mocks/app.ts');
const host = '127.0.0.1';
const mock = createDemoApp().listen(0, host);
await once(mock, 'listening');
const apiUrl = `http://${host}:${mock.address().port}`;
console.log(
  `데모 API ${apiUrl} (데모를 종료하면 게시글 변경 사항이 사라집니다.)`
);

try {
  const cli = fileURLToPath(import.meta.resolve('next/dist/bin/next'));
  const next = spawn(process.execPath, [cli, 'dev', '-H', host, '-p', port], {
    stdio: 'inherit',
    env: {
      ...process.env,
      APP_API_URL: apiUrl,
      AUTH_URL: `http://${host}:${port}`,
      AUTH_SECRET: randomBytes(32).toString('base64url'),
    },
  });
  process.once('SIGINT', () => next.kill('SIGINT'));
  process.once('SIGTERM', () => next.kill('SIGTERM'));
  const [code, signal] = await once(next, 'exit');
  process.exitCode =
    code ?? (signal === 'SIGINT' || signal === 'SIGTERM' ? 0 : 1);
} finally {
  mock.close();
  mock.closeAllConnections();
}
