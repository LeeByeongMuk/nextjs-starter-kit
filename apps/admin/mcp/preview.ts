import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import {
  createServer,
  type IncomingMessage,
  type RequestListener,
  type ServerResponse,
} from 'node:http';
import { join } from 'node:path';

import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { getToolUiResourceUri } from '@modelcontextprotocol/ext-apps/app-bridge';
import {
  EXTENSION_ID,
  RESOURCE_MIME_TYPE,
} from '@modelcontextprotocol/ext-apps/server';
import { runnerImport } from 'vite';

import { buildPage } from './buildPage.ts';
import { firstPage, resourceUri, ToolCallSchema } from './tools.ts';

async function listen(handler: RequestListener) {
  const server = createServer(handler);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string')
    throw new Error('로컬 주소 오류');
  return {
    port: String(address.port),
    close: () => server[Symbol.asyncDispose](),
  };
}

async function startSampleApi() {
  const root = join(import.meta.dirname, '..');
  const { module } = await runnerImport<typeof import('../src/app/api')>(
    join(root, 'src/app/api/index.ts'),
    { root, resolve: { tsconfigPaths: true } }
  );
  const api = await module.createAdminApi(randomUUID());
  return listen((req, res) => {
    const missing = () => res.writeHead(404).end();
    if (
      req.method !== 'GET' ||
      !/^\/api\/notices(?:\?|\/|$)/.test(req.url ?? '')
    )
      return missing();
    api(req, res, missing);
  });
}

async function callTool(
  req: IncomingMessage,
  res: ServerResponse,
  client: Client
) {
  if (req.headers.origin !== 'http://' + req.headers.host)
    return res.writeHead(403).end();
  if (req.headers['content-type'] !== 'application/json')
    return res.writeHead(415).end();
  const size = Number(req.headers['content-length']);
  if (!Number.isSafeInteger(size) || size < 1 || size > 2048)
    return res.writeHead(413).end();
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const request = ToolCallSchema.safeParse(
    JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))
    )
  );
  if (!request.success) return res.writeHead(400).end();
  const result = await client.callTool(request.data);
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(result));
}

async function startHost(client: Client) {
  const { tools } = await client.listTools();
  const tool = tools.find(item => item.name === firstPage.name);
  if (!tool || getToolUiResourceUri(tool) !== resourceUri)
    throw new Error('공개 공지 도구를 찾지 못했습니다.');
  const { contents } = await client.readResource({ uri: resourceUri });
  const resource = contents[0];
  if (
    !resource ||
    resource.uri !== resourceUri ||
    resource.mimeType !== RESOURCE_MIME_TYPE ||
    !('text' in resource)
  )
    throw new Error('공개 공지 화면을 읽지 못했습니다.');
  const view = resource.text;
  const host = await buildPage('host');
  return listen((req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), clipboard-write=()'
    );
    if (
      req.headers.host !== '127.0.0.1:' + req.socket.localPort ||
      req.headersDistinct.host?.length !== 1
    )
      return res.writeHead(403).end();
    if (req.method === 'POST' && req.url === '/tools/call') {
      void callTool(req, res, client).catch(() => res.writeHead(400).end());
      return;
    }
    if (req.method !== 'GET' || (req.url !== '/' && req.url !== '/view'))
      return res.writeHead(404).end();
    const isView = req.url === '/view';
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': isView
        ? "frame-ancestors 'self'; sandbox allow-scripts"
        : "frame-ancestors 'none'",
    });
    res.end(isView ? view : host);
  });
}

/** 로컬 호스트와 테스트 모두 같은 표준 입출력 서버를 실행한다. */
export async function startPreview(apiPort?: string) {
  const sample = apiPort === undefined ? await startSampleApi() : undefined;
  const client = new Client(
    { name: 'local-notices', version: '1.0.0' },
    {
      capabilities: {
        extensions: { [EXTENSION_ID]: { mimeTypes: [RESOURCE_MIME_TYPE] } },
      },
    }
  );
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [join(import.meta.dirname, 'server.ts')],
    env: { NOTICE_API_PORT: apiPort ?? sample!.port },
  });
  let host: Awaited<ReturnType<typeof startHost>> | undefined;
  async function close() {
    await host?.close();
    await client.close();
    await sample?.close();
  }
  try {
    await client.connect(transport);
    host = await startHost(client);
    return { url: 'http://127.0.0.1:' + host.port, client, close };
  } catch (error) {
    await close();
    throw error;
  }
}

if (import.meta.main) {
  const preview = await startPreview(process.env.NOTICE_API_PORT);
  process.stdout.write(`MCP Apps 로컬 호스트 ${preview.url}\n`);
  process.once('SIGINT', preview.close);
  process.once('SIGTERM', preview.close);
}
