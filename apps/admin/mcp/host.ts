import type { CallToolResult } from '@modelcontextprotocol/client';
import {
  AppBridge,
  PostMessageTransport,
} from '@modelcontextprotocol/ext-apps/app-bridge';

import { firstPage } from './tools.ts';

const root = document.getElementById('root')!;
const header = document.createElement('header');
const title = document.createElement('h1');
const status = document.createElement('output');
const frame = document.createElement('iframe');
title.textContent = 'MCP Apps 로컬 호스트';
status.textContent = '연결 중…';
frame.title = '공개 공지';
frame.sandbox.add('allow-scripts');
header.append(title, status);
root.append(header, frame);

async function callTool(
  name: string,
  args: unknown,
  signal?: AbortSignal
): Promise<CallToolResult> {
  try {
    const response = await fetch('/tools/call', {
      method: 'POST',
      credentials: 'omit',
      redirect: 'error',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, arguments: args }),
    });
    if (!response.ok) throw new Error();
    const result = await response.json();
    status.textContent = result.isError ? '조회 실패' : name;
    return result;
  } catch {
    status.textContent = '연결 실패';
    return { isError: true, content: [] };
  }
}

const bridge = new AppBridge(
  null,
  { name: 'local-notices', version: '1.0.0' },
  {
    serverTools: {},
  }
);
bridge.oncalltool = (params, { mcpReq }) =>
  callTool(params.name, params.arguments, mcpReq.signal);
bridge.oninitialized = async () => {
  await bridge.sendToolInput({ arguments: firstPage.arguments });
  await bridge.sendToolResult(
    await callTool(
      firstPage.name,
      firstPage.arguments,
      AbortSignal.timeout(8000)
    )
  );
};
const target = frame.contentWindow!;
await bridge.connect(new PostMessageTransport(target, target));
frame.src = '/view';
