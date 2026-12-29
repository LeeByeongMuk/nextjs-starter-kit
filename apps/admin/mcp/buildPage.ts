import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { build } from 'vite';

function hash(source: string) {
  return `'sha256-${createHash('sha256').update(source).digest('base64')}'`;
}

/** 스크립트와 스타일을 포함한 단일 HTML만 호스트에 전달한다. */
export async function buildPage(page: 'host' | 'view') {
  const host = page === 'host';
  const root = import.meta.dirname;
  const result = await build({
    root,
    configFile: false,
    envDir: false,
    envPrefix: [],
    logLevel: 'silent',
    resolve: { dedupe: ['react', 'react-dom'] },
    define: { 'process.env.NODE_ENV': '"production"' },
    build: {
      write: false,
      lib: {
        entry: join(root, host ? 'host.ts' : 'View.tsx'),
        formats: ['es'],
      },
    },
  });
  const output = Array.isArray(result) ? result[0] : result;
  if (
    !('output' in output) ||
    output.output.length !== 1 ||
    output.output[0].type !== 'chunk' ||
    output.output[0].imports.length ||
    output.output[0].dynamicImports.length
  )
    throw new Error('MCP 화면을 한 파일로 묶지 못했습니다.');
  const script = output.output[0].code
    .replace(/<\/script/gi, '<\\/script')
    .replaceAll('\r\n', '\n');
  const styles = (
    await Promise.all([
      readFile(
        new URL(import.meta.resolve('@frontend-kit/tokens/styles.css')),
        'utf8'
      ),
      readFile(join(root, page + '.css'), 'utf8'),
    ])
  )
    .join('\n')
    .replaceAll('\r\n', '\n');
  const policy = [
    "default-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    'script-src ' + hash(script),
    'style-src ' + hash(styles),
    host
      ? "connect-src 'self'; frame-src 'self'"
      : "connect-src 'none'; frame-src 'none'",
  ].join('; ');
  return `<!doctype html>
<html lang="ko"><head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${host ? 'MCP Apps 로컬 호스트' : '공개 공지'}</title>
<style>${styles}</style>
</head><body><div id="root"></div><script type="module">${script}</script></body></html>`;
}
