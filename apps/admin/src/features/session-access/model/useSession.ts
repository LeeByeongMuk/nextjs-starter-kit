import { toast } from '@frontend-kit/ui';
import { requestAdmin, watchUnauthorized } from '@shared/api/admin';
import {
  createContext,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';

import { type SessionRes, SessionResSchema } from '../api/types';

export const LogoutContext = createContext<(() => Promise<void>) | null>(null);

type SessionState =
  | 'checking'
  | 'suspended'
  | 'failed'
  | 'anonymous'
  | 'expired'
  | 'signedOut'
  | number;

async function session(options: RequestInit): Promise<SessionRes> {
  return SessionResSchema.parse(await requestAdmin('/session', options));
}

export interface SessionRecovery {
  start: (scope?: string) => void;
  interrupt: () => void;
}

export function useSession(recovery: SessionRecovery) {
  const [state, setState] = useState<SessionState>('checking');
  const pending = useRef<AbortController | null>(null);
  const signingOut = useRef<AbortController | null>(null);
  const active = useRef<number | null>(null);
  const revocation = useRef({ through: 0, recheck: false });
  const channel = useRef<BroadcastChannel | null>(null);

  const close = useCallback(
    (reason: 'expired' | 'signedOut' | 'failed', discard = false) => {
      const requested =
        signingOut.current && signingOut.current === pending.current;
      if (requested) {
        // 만료 시에는 응답 전에도 다른 탭이 서버 상태를 확인할 수 있게 한다.
        if (reason === 'expired' && active.current !== null)
          channel.current?.postMessage({
            type: 'logout',
            expiresAt: active.current,
            recheck: true,
          });
        // 이전 로그아웃의 재확인이 먼저 끝나도 직접 폐기한 세션은 끝까지 알린다.
        pending.current = null;
        signingOut.current = null;
      }
      if (discard || requested) recovery.start();
      else if (active.current !== null) recovery.interrupt();
      active.current = null;
      pending.current?.abort();
      toast.dismiss();
      setState(reason);
    },
    [recovery]
  );

  const accept = useCallback(
    async (initial: SessionRes, signal: AbortSignal) => {
      let result = initial;
      while (!signal.aborted) {
        if (
          !result.authenticated ||
          result.expiresAt <= revocation.current.through
        )
          return close('signedOut');
        if (result.expiresAt <= Date.now()) return close('expired');
        if (!revocation.current.recheck) {
          recovery.start(result.draftScope);
          active.current = result.expiresAt;
          setState(result.expiresAt);
          return;
        }
        // 재확인 중에도 별도의 종료 알림이 올 수 있다.
        revocation.current.recheck = false;
        result = await session({ signal });
      }
    },
    [close, recovery]
  );

  useEffect(() => {
    if (state !== 'checking') return;
    const controller = new AbortController();
    revocation.current = { through: 0, recheck: false };
    pending.current = controller;
    const { signal } = controller;
    session({ signal })
      .then(result => {
        if (signal.aborted) return;
        if (!result.authenticated) setState('anonymous');
        else return accept(result, signal);
      })
      .catch(() => {
        if (!signal.aborted) setState('failed');
      });
    return () => controller.abort();
  }, [state, accept]);

  useLayoutEffect(() => {
    let recheck: AbortController | undefined;
    async function confirmLogout(expiresAt: number, uncertain: boolean) {
      recheck?.abort();
      recheck = new AbortController();
      const { signal } = recheck;
      // 종료 시각이 없는 재시도 알림에만 한 번 더 확인하고 초안을 보존한다.
      for (let attempt = 0; attempt < 2; attempt++) {
        const result = await session({ signal }).catch(() => null);
        if (signal.aborted || active.current !== expiresAt) return;
        if (result) {
          // 폐기 응답을 잃은 사이 다른 탭이 새 쿠키로 로그인했을 수 있다.
          if (
            !result.authenticated ||
            (uncertain && result.expiresAt !== expiresAt)
          )
            close('signedOut');
          return;
        }
        if (!uncertain || signingOut.current) return;
      }
      close('failed');
    }

    if (typeof BroadcastChannel !== 'undefined') {
      channel.current = new BroadcastChannel('frontend-kit.admin.session');
      channel.current.onmessage = event => {
        const message = event.data;
        if (
          message?.type !== 'logout' ||
          !Number.isSafeInteger(message.expiresAt)
        )
          return;
        if (active.current !== null && active.current <= message.expiresAt)
          close('signedOut');
        else if (active.current !== null)
          void confirmLogout(active.current, message.recheck === true);
        // 조회·로그인 응답보다 먼저 도착한 로그아웃은 응답의 만료 시각과 대조한다.
        else if (pending.current && !pending.current.signal.aborted) {
          revocation.current.through = Math.max(
            revocation.current.through,
            message.expiresAt
          );
          if (message.recheck === true) revocation.current.recheck = true;
        }
      };
    }
    function suspend(event: PageTransitionEvent) {
      if (!event.persisted) return;
      recheck?.abort();
      recovery.start();
      active.current = null;
      pending.current?.abort();
      // 뒤로 가기 캐시에 보호된 화면이나 입력값이 남지 않게 한다.
      flushSync(() => setState('suspended'));
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) {
        setState('checking');
      }
    }
    window.addEventListener('pagehide', suspend);
    window.addEventListener('pageshow', restore);
    return () => {
      recheck?.abort();
      pending.current?.abort();
      channel.current?.close();
      channel.current = null;
      window.removeEventListener('pagehide', suspend);
      window.removeEventListener('pageshow', restore);
    };
  }, [close, recovery]);

  useLayoutEffect(() => {
    if (typeof state !== 'number') return;
    const expiresAt = state;
    const expire = () => close('expired');
    const unsubscribe = watchUnauthorized(expire);
    let timer: number;
    function schedule() {
      window.clearTimeout(timer);
      const remaining = expiresAt - Date.now();
      if (remaining <= 0) expire();
      else timer = window.setTimeout(schedule, Math.min(remaining, 2147483647));
    }
    schedule();
    document.addEventListener('visibilitychange', schedule);
    return () => {
      unsubscribe();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [state, close]);

  async function login(password: string) {
    const controller = new AbortController();
    revocation.current = { through: 0, recheck: false };
    pending.current = controller;
    const result = await session({
      method: 'POST',
      body: JSON.stringify({ password }),
      signal: controller.signal,
    });
    if (!result.authenticated || result.expiresAt <= Date.now())
      throw new Error('로그인 실패');
    await accept(result, controller.signal);
  }

  async function logout() {
    if (typeof state !== 'number' || active.current !== state) return;
    const controller = new AbortController();
    pending.current = controller;
    signingOut.current = controller;
    const { signal } = controller;
    let revokedExpiresAt: number | undefined;
    try {
      const result = await session({
        method: 'DELETE',
        headers: { 'X-Admin-Revoke-Only': '1' },
        signal,
      });
      if (signal.aborted) return;
      if (result.authenticated) throw new Error('로그아웃 실패');
      // 다른 탭의 재로그인으로 현재 쿠키와 이 탭의 만료 시각이 달라질 수 있다.
      revokedExpiresAt = result.revokedExpiresAt;
    } catch (error) {
      if (signal.aborted) return;
      if (pending.current === controller) throw error;
      // 화면이 닫힌 후 응답까지 유실되면 다른 탭에서 폐기 여부를 다시 확인한다.
    } finally {
      if (signingOut.current === controller) signingOut.current = null;
    }
    if (pending.current === controller && active.current === state)
      close('signedOut', true);
    channel.current?.postMessage({
      type: 'logout',
      expiresAt: revokedExpiresAt ?? state,
      recheck: revokedExpiresAt === undefined,
    });
  }

  function retry() {
    setState('checking');
  }

  return { state, retry, login, logout };
}
