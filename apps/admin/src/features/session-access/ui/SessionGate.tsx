import { Button } from '@frontend-kit/ui';
import { AdminRoleContext } from '@shared/api/admin';
import { PanelsTopLeft } from 'lucide-react';
import { type ReactNode, useLayoutEffect } from 'react';
import { FormProvider } from 'react-hook-form';

import {
  LogoutContext,
  type SessionRecovery,
  useSession,
} from '../model/useSession';
import { useSignInForm } from '../model/useSignInForm';
import SignInForm from './SignInForm';

function SignIn({ login }: { login: (password: string) => Promise<void> }) {
  const methods = useSignInForm();
  return (
    <FormProvider {...methods}>
      <SignInForm login={login} />
    </FormProvider>
  );
}

interface SessionGateProps {
  children: ReactNode;
  recovery: SessionRecovery;
}

export default function SessionGate({ children, recovery }: SessionGateProps) {
  const { state, retry, login, logout } = useSession(recovery);
  const authenticated = typeof state === 'object';

  useLayoutEffect(() => {
    if (!authenticated) document.title = '운영 콘솔 로그인';
  }, [authenticated]);

  if (authenticated)
    return (
      <AdminRoleContext value={state.role} key={state.role}>
        <LogoutContext value={logout}>{children}</LogoutContext>
      </AdminRoleContext>
    );

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-12 sm:px-8">
      <h1 className="flex items-center gap-3 text-2xl font-bold tracking-tight">
        <span className="grid size-9 place-items-center rounded-lg bg-accent text-inverse">
          <PanelsTopLeft size={22} aria-hidden />
        </span>
        운영 콘솔 로그인
      </h1>
      <p className="mt-4 border-b border-line pb-6 text-sm leading-6 text-muted">
        서버 예제용 비밀번호를 입력하세요. 서버를 다시 시작하면 회원과 게시글이
        초기화됩니다.
      </p>
      <div className="mt-6">
        {state === 'checking' || state === 'suspended' ? (
          <p role="status">로그인 상태를 확인하고 있습니다.</p>
        ) : state === 'failed' ? (
          <>
            <p role="alert" className="text-danger">
              로그인 상태를 확인하지 못했습니다. 서버 연결을 확인해 주세요.
            </p>
            <Button className="mt-5 w-full" onClick={retry}>
              다시 시도
            </Button>
          </>
        ) : (
          <>
            {(state === 'expired' || state === 'changed') && (
              <p role="alert" className="mb-4 text-danger">
                {state === 'changed'
                  ? '로그인 권한이 바뀌었습니다. 다시 로그인해 주세요.'
                  : '로그인 시간이 만료되었습니다. 다시 로그인해 주세요.'}
              </p>
            )}
            {state === 'restarted' && (
              <p role="alert" className="mb-4 text-danger">
                연결한 서버가 바뀌었습니다. 다시 로그인해 주세요.
              </p>
            )}
            {state === 'signedOut' && (
              <p role="status" className="mb-4">
                로그아웃했습니다.
              </p>
            )}
            <SignIn login={login} />
          </>
        )}
      </div>
    </main>
  );
}
