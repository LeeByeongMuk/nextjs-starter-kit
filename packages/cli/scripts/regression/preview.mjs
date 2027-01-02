import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const host = '127.0.0.1';

/** 다른 출처의 요청을 차단하고 Starter 첫 화면의 API·인증 의존성을 감지한다. */
export async function restrictRequests(
  page,
  url,
  errors,
  { starter = false } = {}
) {
  const expected = new URL(url).origin;
  await page.route('**/*', route => {
    const { origin, protocol, pathname } = new URL(route.request().url());
    if (protocol === 'data:' || protocol === 'blob:') return route.continue();
    if (origin !== expected) errors.push('외부 네트워크 요청');
    else if (
      starter &&
      /^\/(api|post|account|signin|signup)(?:\/|$)/.test(pathname)
    )
      errors.push('Starter 첫 화면에서 API 또는 Playground 경로 요청');
    else return route.continue();
    return route.abort();
  });
}

async function availablePort() {
  const server = createServer();
  server.listen(0, host);
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  return port;
}

export async function waitForPreview(url, stopped) {
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline && !stopped()) {
    let response;
    try {
      response = await fetch(url, {
        signal: AbortSignal.timeout(3000),
        redirect: 'error',
      });
    } catch (error) {
      // Vite나 Next가 수신을 시작하는 동안 루프백 연결이 재설정될 수 있다.
      if (
        !['ECONNREFUSED', 'ECONNRESET'].includes(error.cause?.code) &&
        error.name !== 'TimeoutError'
      )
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

export async function preview(
  directory,
  template,
  inspect,
  { path = '/a2ui', api = false, env = {} } = {}
) {
  const port = String(await availablePort());
  const url = `http://${host}:${port}${path}`;
  const tool = template === 'next' ? 'next' : 'vite';
  const resolve = createRequire(join(directory, 'package.json')).resolve;
  const manifest = resolve(tool + '/package.json');
  const root = dirname(manifest);
  const { bin } = JSON.parse(readFileSync(manifest, 'utf8'));
  const args =
    tool === 'next'
      ? ['start', '--hostname', host]
      : ['preview', '--host', host, '--strictPort'];
  if (api) args.push('--mode', 'api');
  return runServer(
    directory,
    [join(root, bin[tool]), ...args, '--port', port],
    env,
    url,
    inspect
  );
}

/** 브라우저 검사 중에만 Playground의 모의 API를 루프백에서 실행한다. */
export async function withMockApi(directory, inspect) {
  const port = String(await availablePort());
  const origin = `http://${host}:${port}`;
  return runServer(
    directory,
    ['--import', 'tsx', 'src/shared/api/mocks/server.ts'],
    { APP_API_HOST: host, APP_API_PORT: port },
    origin + '/api/users',
    () => inspect(origin)
  );
}

async function runServer(directory, args, env, url, inspect) {
  const child = spawn(process.execPath, args, {
    cwd: directory,
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, ...env },
  });
  const closed = new Promise(resolve => child.once('close', resolve));
  try {
    await once(child, 'spawn');
    await waitForPreview(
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
