import { createContext, useContext } from 'react';

declare const __ADMIN_API__: boolean;

/** 서버 세션의 권한은 목록 속 가상 회원의 역할과 무관하다. */
export const AdminRoleContext = createContext<'admin' | 'viewer' | null>(null);

/** 로컬 예제는 편집할 수 있고 서버 모드에서는 관리자 권한이 필요하다. */
export function useReadOnly() {
  const role = useContext(AdminRoleContext);
  return isApiMode() && role !== 'admin';
}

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

type AccessListener = (status: 401 | 403) => void;
let onUnauthorized: AccessListener | undefined;

export function watchUnauthorized(listener: AccessListener) {
  onUnauthorized = listener;
  return () => {
    if (onUnauthorized === listener) onUnauthorized = undefined;
  };
}

// 변경 요청은 중단한 뒤에도 서버에 반영될 수 있어 조회에만 시간 제한을 둔다.
function requestSignal({ method = 'GET', signal }: RequestInit) {
  if (method.toUpperCase() !== 'GET') return signal;
  const timeout = AbortSignal.timeout(15_000);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

export async function requestAdmin(
  path: string,
  options: RequestInit = {}
): Promise<unknown> {
  const headers = new Headers(options.headers);
  headers.set('X-Admin-Request', '1');
  if (options.body != null) headers.set('Content-Type', 'application/json');
  const listener = onUnauthorized;
  const signal = requestSignal(options);
  let response;
  try {
    response = await fetch('/api' + path, {
      ...options,
      signal,
      headers,
      credentials: 'same-origin',
      mode: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
    });
  } catch {
    signal?.throwIfAborted();
    throw new AdminApiError(0, 'NETWORK_ERROR');
  }

  signal?.throwIfAborted();
  // 이전 세션의 늦은 응답이 새 로그인을 취소하지 않게 한다.
  if (
    (response.status === 401 || response.status === 403) &&
    path !== '/session' &&
    listener === onUnauthorized
  ) {
    listener?.(response.status);
  }
  return readResponse(response, signal);
}

async function readResponse(
  response: Response,
  signal?: AbortSignal | null
): Promise<unknown> {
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
    signal?.throwIfAborted();
    throw new AdminApiError(response.status, 'INVALID_RESPONSE');
  }
  signal?.throwIfAborted();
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
