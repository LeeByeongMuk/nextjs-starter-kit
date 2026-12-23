import { Button, Input, ValidationError } from '@frontend-kit/ui';
import { AdminApiError } from '@shared/api/admin';
import { useRef } from 'react';
import { useFormContext } from 'react-hook-form';

import type { SignInFormInput } from '../model/form';

interface SignInFormProps {
  login: (password: string) => Promise<void>;
}

export default function SignInForm({ login }: SignInFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    resetField,
    formState: { errors, isSubmitting },
  } = useFormContext<SignInFormInput>();
  const pending = useRef(false);

  async function handleLogin({ password }: SignInFormInput) {
    if (pending.current) return;
    pending.current = true;
    try {
      await login(password);
    } catch (error) {
      const status = error instanceof AdminApiError ? error.status : 0;
      resetField('password');
      if (status === 401) {
        setError(
          'password',
          { message: '비밀번호가 일치하지 않습니다.' },
          { shouldFocus: true }
        );
      } else {
        setError('root', {
          message:
            status === 429
              ? '로그인 시도 횟수를 초과했습니다. 잠시 후 다시 시도해 주세요.'
              : '로그인하지 못했습니다. 서버 연결을 확인하고 다시 시도해 주세요.',
        });
      }
    } finally {
      pending.current = false;
    }
  }

  return (
    <form
      method="post"
      noValidate
      onSubmit={event => void handleSubmit(handleLogin)(event)}
    >
      <label htmlFor="password" className="mb-2 block font-semibold">
        비밀번호
      </label>
      <Input
        {...register('password')}
        id="password"
        type="password"
        autoComplete="current-password"
        required
        readOnly={isSubmitting}
        aria-invalid={!!errors.password}
        aria-describedby={errors.password ? 'password-error' : undefined}
      />
      <ValidationError
        id="password-error"
        isError={!!errors.password}
        message={errors.password?.message}
      />
      {errors.root && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {errors.root.message}
        </p>
      )}
      <Button type="submit" className="mt-6 w-full" disabled={isSubmitting}>
        {isSubmitting ? '로그인 중…' : '로그인'}
      </Button>
    </form>
  );
}
