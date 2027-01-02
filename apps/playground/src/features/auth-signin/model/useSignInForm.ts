'use client';

import { signInCredentials } from '@entities/auth';
import { toast } from '@frontend-kit/ui';
import { zodResolver } from '@hookform/resolvers/zod';
import { documentNavigation } from '@shared/lib/url';
import { useSession } from 'next-auth/react';
import { type FormEvent, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';

import { resolveCallbackUrl } from '../lib/resolveCallbackUrl';
import {
  SIGN_IN_DEFAULT_VALUES,
  type SignInFormInput,
  SignInFormSchema,
} from './form';

const requestError = '로그인 요청을 완료하지 못했습니다. 다시 시도해 주세요.';

/** 로그인 입력과 같은 출처의 복귀 경로를 관리한다. */
export function useSignInForm() {
  const { status } = useSession();
  const isCheckingSession = status === 'loading';
  const submitting = useRef(false);
  const [isBusy, setIsBusy] = useState(false);
  const methods = useForm<SignInFormInput>({
    defaultValues: SIGN_IN_DEFAULT_VALUES,
    resolver: zodResolver(SignInFormSchema),
  });

  const handleSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isCheckingSession || submitting.current) return;

    submitting.current = true;
    toast.dismiss();
    let navigating = false;
    let failureMessage: string | undefined;
    try {
      await methods.handleSubmit(async data => {
        setIsBusy(true);
        const { origin, search } = window.location;
        const callbackUrl = new URLSearchParams(search).get('callbackUrl');
        const result = await signInCredentials(data);
        if (result === 'success') {
          documentNavigation.assign(resolveCallbackUrl(callbackUrl, origin));
          navigating = true;
          return;
        }
        failureMessage =
          result === 'invalid-credentials'
            ? '로그인하지 못했습니다. 이메일과 비밀번호를 확인해 주세요.'
            : requestError;
      })(event);
    } catch {
      failureMessage = requestError;
    } finally {
      if (!navigating) {
        submitting.current = false;
        setIsBusy(false);
      }
    }
    if (failureMessage) toast.error(failureMessage);
  };

  return { handleSignIn, isBusy, isCheckingSession, methods };
}
