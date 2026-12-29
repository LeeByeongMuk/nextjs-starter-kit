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

async function verifier(password: string) {
  const salt = randomBytes(16);
  const expected = await hashPassword(password, salt);
  return async (input: string) =>
    timingSafeEqual(expected, await hashPassword(input, salt));
}

interface ActiveSession {
  expiresAt: number;
  role: 'admin' | 'viewer';
}

/** 로그인으로 확인한 권한과 만료 시각은 서버 세션에만 저장한다. */
export async function createSessions(
  password: string,
  viewerPassword?: string
) {
  const valid = (value: string) =>
    value.trim().length >= 12 && value.length <= 128;
  if (!valid(password))
    throw new Error('ADMIN_PASSWORD는 12~128자로 설정해 주세요.');
  if (
    viewerPassword !== undefined &&
    (!valid(viewerPassword) || password.trim() === viewerPassword.trim())
  )
    throw new Error(
      'ADMIN_VIEWER_PASSWORD는 ADMIN_PASSWORD와 다른 12~128자로 설정해 주세요.'
    );
  const isAdmin = await verifier(password);
  const isViewer =
    viewerPassword === undefined ? undefined : await verifier(viewerPassword);
  let verifying = 0;
  const sessions = new Map<string, ActiveSession>();
  const draftScope = randomUUID();
  let failures: number[] = [];
  let lastExpiry = 0;

  function authenticated(session: ActiveSession) {
    return {
      authenticated: true as const,
      ...session,
      ...(session.role === 'admin' && { draftScope }),
    };
  }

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
      const current = sessions.get(token);
      if (current && Date.now() < current.expiresAt)
        return authenticated(current);
      sessions.delete(token);
      return { authenticated: false as const, expiresAt: null };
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
      let role: ActiveSession['role'];
      verifying++;
      try {
        // 역할에 따라 검증을 조기 종료하지 않으며 한 요청의 해시 메모리를 중첩하지 않는다.
        const admin = await isAdmin(input.password);
        const viewer = await isViewer?.(input.password);
        if (!admin && !viewer) {
          failures.push(Date.now());
          throw new ApiError(401, 'unauthorized');
        }
        role = admin ? 'admin' : 'viewer';
      } finally {
        verifying--;
      }
      const now = Date.now();
      // 조회 권한만으로 관리자 비밀번호의 시도 제한을 초기화할 수 없다.
      if (role === 'admin') failures = [];
      sessions.delete(token);
      for (const [key, session] of sessions) {
        if (session.expiresAt <= now || sessions.size >= MAX_SESSIONS)
          sessions.delete(key);
      }
      const value = randomBytes(32).toString('base64url');
      // 탭 간 로그아웃 알림에서 같은 밀리초에 생성한 세션도 구분한다.
      const expiresAt = Math.max(now + LIFETIME_SECONDS * 1000, lastExpiry + 1);
      lastExpiry = expiresAt;
      const current = { expiresAt, role };
      sessions.set(value, current);
      setCookie(value, LIFETIME_SECONDS);
      return authenticated(current);
    }

    function logout() {
      const revokedExpiresAt = sessions.get(token)?.expiresAt;
      sessions.delete(token);
      // 폐기 응답이 늦게 도착해도 이후 로그인에서 교체한 쿠키를 지우지 않는다.
      if (req.headers['x-admin-revoke-only'] !== '1') setCookie('', 0);
      return { ...status(), revokedExpiresAt };
    }

    function requireLogin() {
      const current = status();
      if (!current.authenticated) throw new ApiError(401, 'unauthorized');
      if (req.method !== 'GET' && current.role !== 'admin')
        throw new ApiError(403, 'forbidden');
      return current.role;
    }

    function requireAdmin() {
      if (requireLogin() !== 'admin') throw new ApiError(403, 'forbidden');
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

    return { handle, requireAdmin, requireLogin };
  };
}
