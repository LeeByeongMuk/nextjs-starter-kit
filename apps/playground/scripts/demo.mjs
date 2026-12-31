import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

let port;
let draftModel;
let ollamaPort;
try {
  const { values } = parseArgs({
    options: {
      port: { type: 'string', short: 'p', default: '3000' },
      'draft-model': { type: 'string' },
      'ollama-port': { type: 'string' },
    },
  });
  port = values.port;
  draftModel = values['draft-model'];
  ollamaPort = values['ollama-port'];
} catch {
  console.error(
    'npm run demo -- --port 3100 [--draft-model gemma3:4b] [--ollama-port 11434]'
  );
  process.exit(1);
}
if (
  draftModel !== undefined &&
  !['gemma3:4b', 'qwen2.5:7b'].includes(draftModel)
) {
  console.error('로컬 초안에는 gemma3:4b 또는 qwen2.5:7b를 지정하세요.');
  process.exit(1);
}
if (
  ollamaPort !== undefined &&
  (!draftModel ||
    !/^[1-9]\d{3,4}$/.test(ollamaPort) ||
    Number(ollamaPort) < 1024 ||
    Number(ollamaPort) > 65535)
) {
  console.error(
    '로컬 모델을 선택하고 Ollama 포트를 1024~65535 사이로 지정하세요.'
  );
  process.exit(1);
}
if (draftModel && port === (ollamaPort ?? '11434')) {
  console.error('데모와 Ollama는 서로 다른 포트를 사용하세요.');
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
if (draftModel) {
  console.log(`로컬 초안 · ${draftModel} · http://${host}:${port}/assistant`);
}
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
      KIT_DRAFT_MODEL: draftModel ?? '',
      KIT_DRAFT_PORT: port,
      KIT_OLLAMA_PORT: ollamaPort ?? '11434',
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
