import { argon2, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { promisify } from 'node:util';

import { ApiError, checkOrigin, readJson } from './http';
import { LoginReqSchema, parse } from './types';

const LIFETIME_SECONDS = 30 * 60;
const MAX_SESSIONS = 64;
const FAILURE_WINDOW = 60_000;
const MAX_FAILURES = 5;

const deriveKey = promisify(argon2);

function hashPassword(message: string, salt: Buffer) {
  return deriveKey('argon2id', {
    message,
    nonce: salt,
    memory: 19 * 1024,
    passes: 2,
    parallelism: 1,
    tagLength: 32,
  });
}

/** 운영자 한 명의 브라우저별 세션과 실패 횟수를 서버 인스턴스에 격리한다. */
export async function createSessions(password: string) {
  if (password.trim().length < 12 || password.length > 128) {
    throw new Error('ADMIN_PASSWORD는 12~128자로 설정해 주세요.');
  }
  const salt = randomBytes(16);
  const expected = await hashPassword(password, salt);
  let verifying = 0;
  const sessions = new Map<string, number>();
  const draftScope = randomUUID();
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
        return { authenticated: true, expiresAt, draftScope };
      sessions.delete(token);
      return { authenticated: false, expiresAt: null };
    }

    async function login(body: unknown) {
      const started = Date.now();
      failures = failures.filter(at => at + FAILURE_WINDOW > started);
      // 비동기 검증 중인 시도도 포함해 동시 요청의 메모리 사용량을 제한한다.
      if (failures.length + verifying >= MAX_FAILURES) {
        const seconds = failures.length
          ? Math.ceil((failures[0] + FAILURE_WINDOW - started) / 1000)
          : 1;
        res.setHeader('Retry-After', seconds);
        throw new ApiError(429, 'rate_limited');
      }
      const input = parse(LoginReqSchema, body);
      verifying++;
      try {
        const actual = await hashPassword(input.password, salt);
        if (!timingSafeEqual(expected, actual)) {
          failures.push(Date.now());
          throw new ApiError(401, 'unauthorized');
        }
      } finally {
        verifying--;
      }
      const now = Date.now();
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
      return { authenticated: true, expiresAt, draftScope };
    }

    function logout() {
      const revokedExpiresAt = sessions.get(token);
      sessions.delete(token);
      // 폐기 응답이 늦게 도착해도 이후 로그인에서 교체한 쿠키를 지우지 않는다.
      if (req.headers['x-admin-revoke-only'] !== '1') setCookie('', 0);
      return { ...status(), revokedExpiresAt };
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
