import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

import { ApiError, checkOrigin, readJson } from './http';
import { LoginReqSchema, parse } from './types';

const LIFETIME_SECONDS = 30 * 60;
const MAX_SESSIONS = 64;
const FAILURE_WINDOW = 60_000;
const MAX_FAILURES = 5;

function digest(value: string) {
  return createHash('sha256').update(value).digest();
}

/** 운영자 한 명의 브라우저별 세션과 실패 횟수를 서버 인스턴스에 격리한다. */
export function createSessions(password: string) {
  if (password.trim().length < 12 || password.length > 128) {
    throw new Error('ADMIN_PASSWORD는 12~128자로 설정해 주세요.');
  }
  const expected = digest(password);
  const sessions = new Map<string, number>();
  let failures: number[] = [];
  let lastExpiry = 0;

  return function session(req: IncomingMessage, res: ServerResponse) {
    const { name, secure } = checkOrigin(req);
    const prefix = name + '=';
    const token =
      req.headers.cookie
        ?.split(';')
        .map(part => part.trim())
        .find(part => part.startsWith(prefix))
        ?.slice(prefix.length) ?? '';

    function setCookie(value: string, seconds: number) {
      res.setHeader(
        'Set-Cookie',
        `${prefix}${value}; Path=/api; Max-Age=${seconds}; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`
      );
    }

    function status() {
      const expiresAt = sessions.get(token);
      if (expiresAt && Date.now() < expiresAt)
        return { authenticated: true, expiresAt };
      sessions.delete(token);
      return { authenticated: false, expiresAt: null };
    }

    function login(body: unknown) {
      const now = Date.now();
      failures = failures.filter(at => at + FAILURE_WINDOW > now);
      if (failures.length >= MAX_FAILURES) {
        res.setHeader(
          'Retry-After',
          Math.ceil((failures[0] + FAILURE_WINDOW - now) / 1000)
        );
        throw new ApiError(429, 'rate_limited');
      }
      const input = parse(LoginReqSchema, body);
      if (!timingSafeEqual(expected, digest(input.password))) {
        failures.push(now);
        throw new ApiError(401, 'unauthorized');
      }
      failures = [];
      sessions.delete(token);
      for (const [key, expiry] of sessions) {
        if (expiry <= now || sessions.size >= MAX_SESSIONS)
          sessions.delete(key);
      }
      const value = randomBytes(32).toString('base64url');
      // 탭 간 로그아웃 알림에서 같은 밀리초에 생성한 세션도 구분한다.
      const expiresAt = Math.max(now + LIFETIME_SECONDS * 1000, lastExpiry + 1);
      lastExpiry = expiresAt;
      sessions.set(value, expiresAt);
      setCookie(value, LIFETIME_SECONDS);
      return { authenticated: true, expiresAt };
    }

    function logout() {
      sessions.delete(token);
      setCookie('', 0);
      return status();
    }

    function requireLogin() {
      if (!status().authenticated) throw new ApiError(401, 'unauthorized');
    }

    async function handle() {
      if (req.method === 'GET') return status();
      if (req.method === 'POST') return login(await readJson(req));
      if (req.method === 'DELETE') {
        if (
          req.headers['transfer-encoding'] ||
          Number(req.headers['content-length']) > 0
        ) {
          throw new ApiError(400, 'invalid');
        }
        return logout();
      }
      throw new ApiError(405, 'method');
    }

    return { handle, requireLogin };
  };
}
