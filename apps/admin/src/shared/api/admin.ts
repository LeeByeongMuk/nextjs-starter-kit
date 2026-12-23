declare const __ADMIN_API__: boolean;

export function isApiMode(): boolean {
  return typeof __ADMIN_API__ !== 'undefined' && __ADMIN_API__;
}

export class AdminApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string
  ) {
    super('관리자 요청을 처리하지 못했습니다.');
  }
}

let onUnauthorized: (() => void) | undefined;

export function watchUnauthorized(listener: () => void) {
  onUnauthorized = listener;
  return () => {
    if (onUnauthorized === listener) onUnauthorized = undefined;
  };
}

export async function requestAdmin(
  path: string,
  options: RequestInit = {}
): Promise<unknown> {
  const headers = new Headers(options.headers);
  headers.set('X-Admin-Request', '1');
  if (options.body != null) headers.set('Content-Type', 'application/json');
  const listener = onUnauthorized;
  let response;
  try {
    response = await fetch('/api' + path, {
      ...options,
      headers,
      credentials: 'same-origin',
      mode: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new AdminApiError(0, 'NETWORK_ERROR');
  }

  // 이전 세션의 늦은 응답이 새 로그인을 취소하지 않게 한다.
  if (
    response.status === 401 &&
    path !== '/session' &&
    listener === onUnauthorized &&
    !options.signal?.aborted
  ) {
    listener?.();
  }
  return readResponse(response);
}

async function readResponse(response: Response): Promise<unknown> {
  if (
    response.headers
      .get('content-type')
      ?.split(';')[0]
      ?.trim()
      .toLowerCase() !== 'application/json'
  ) {
    throw new AdminApiError(response.status, 'INVALID_RESPONSE');
  }
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new AdminApiError(response.status, 'INVALID_RESPONSE');
  }
  if (!response.ok) {
    const code =
      data &&
      typeof data === 'object' &&
      'code' in data &&
      typeof data.code === 'string'
        ? data.code
        : 'REQUEST_FAILED';
    throw new AdminApiError(response.status, code);
  }
  return data;
}
