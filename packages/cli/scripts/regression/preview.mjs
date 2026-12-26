import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const host = '127.0.0.1';

async function availablePort() {
  const server = createServer();
  server.listen(0, host);
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  return port;
}

async function ready(url, stopped) {
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline && !stopped()) {
    let response;
    try {
      response = await fetch(url, {
        signal: AbortSignal.timeout(3000),
        redirect: 'error',
      });
    } catch (error) {
      if (error.cause?.code !== 'ECONNREFUSED' && error.name !== 'TimeoutError')
        throw error;
      await delay(100);
      continue;
    }
    await response.body?.cancel();
    if (!response.ok) throw new Error(`${url} 응답 ${response.status}`);
    return;
  }
  throw new Error(`미리보기 서버를 시작하지 못했습니다. ${url}`);
}

export async function preview(directory, template, inspect) {
  const port = String(await availablePort());
  const url = `http://${host}:${port}/a2ui`;
  const tool = template === 'next' ? 'next' : 'vite';
  const root = join(directory, 'node_modules', tool);
  const { bin } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const args =
    tool === 'next'
      ? ['start', '--hostname', host]
      : ['preview', '--host', host, '--strictPort'];
  const child = spawn(
    process.execPath,
    [join(root, bin[tool]), ...args, '--port', port],
    { cwd: directory, stdio: ['ignore', 'ignore', 'inherit'] }
  );
  const closed = new Promise(resolve => child.once('close', resolve));
  try {
    await once(child, 'spawn');
    await ready(
      url,
      () => child.exitCode !== null || child.signalCode !== null
    );
    return await inspect(url);
  } finally {
    const force = setTimeout(() => child.kill('SIGKILL'), 5000);
    child.kill();
    await closed;
    clearTimeout(force);
  }
}
