import 'server-only';

import type { ZodType } from 'zod';

/** API가 반환한 HTTP 상태를 호출부에 보존한다. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * 서버에서 설정한 API에 요청한다.
 * 스키마를 주면 응답을 검증해 선언한 필드만 반환하고, 없으면 검증하지 않은 값을 unknown으로 반환한다.
 */
export async function fetchApi<Response>(
  path: string,
  options: RequestInit & { schema: ZodType<Response> }
): Promise<Response>;
export async function fetchApi(
  path: string,
  options?: RequestInit
): Promise<unknown>;
export async function fetchApi(
  path: string,
  { schema, ...options }: RequestInit & { schema?: ZodType } = {}
): Promise<unknown> {
  if (!/^\/(?![/\\])/.test(path)) {
    throw new Error('API 요청 경로가 올바르지 않습니다.');
  }

  const base = process.env.APP_API_URL;
  if (!base) {
    throw new Error('APP_API_URL 설정이 필요합니다.');
  }
  const requestUrl = `${base.replace(/\/$/, '')}${path}`;

  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');

  const res = await fetch(requestUrl, {
    ...options,
    headers,
    redirect: 'error',
  });
  if (!res.ok) {
    throw new ApiError(res.status, res.statusText);
  }

  const text = await res.text();
  const body: unknown = text.length ? JSON.parse(text) : undefined;
  return schema ? schema.parse(body) : body;
}
