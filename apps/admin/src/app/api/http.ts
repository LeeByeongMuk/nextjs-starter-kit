import type { IncomingMessage } from 'node:http';
import { TLSSocket } from 'node:tls';
import { TextDecoder } from 'node:util';

const MAX_BODY_BYTES = 128 * 1024;

/** 클라이언트에 공개해도 되는 오류 코드만 전달한다. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string
  ) {
    super(code);
  }
}

/** 프록시 헤더에 의존하지 않고 실제 수신 포트와 요청 출처를 검사한다. */
export function checkOrigin(req: IncomingMessage) {
  const { socket, headers } = req;
  const secure = socket instanceof TLSSocket && socket.encrypted;
  const port = socket.localPort;
  const suffix = port === (secure ? 443 : 80) ? '' : `:${port}`;
  const host = headers.host;
  const origin = `${secure ? 'https' : 'http'}://${host}`;
  if (
    !port ||
    !['127.0.0.1', 'localhost', '[::1]'].some(name => host === name + suffix) ||
    req.headersDistinct.host?.length !== 1 ||
    (headers.origin !== undefined && headers.origin !== origin) ||
    (req.method !== 'GET' &&
      (headers.origin !== origin || headers['x-admin-request'] !== '1'))
  ) {
    throw new ApiError(403, 'forbidden');
  }
  return { name: `admin_session_${port}`, secure };
}

/** 본문의 실제 크기를 제한하고 잘못된 UTF-8과 JSON을 거절한다. */
export async function readJson(req: IncomingMessage): Promise<unknown> {
  if (
    !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(
      req.headers['content-type'] ?? ''
    )
  ) {
    throw new ApiError(415, 'unsupported');
  }
  if (Number(req.headers['content-length']) > MAX_BODY_BYTES) {
    throw new ApiError(413, 'too_large');
  }
  let bytes = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > MAX_BODY_BYTES) throw new ApiError(413, 'too_large');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))
    );
  } catch {
    throw new ApiError(400, 'invalid');
  }
}
