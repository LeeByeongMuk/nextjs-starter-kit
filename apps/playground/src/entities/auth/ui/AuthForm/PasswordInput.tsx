'use client';

import { Input, ValidationError } from '@frontend-kit/ui';
import { useFormContext } from 'react-hook-form';

interface Props {
  autoComplete?: 'current-password' | 'new-password';
}

/** 비밀번호 규칙과 오류를 입력에 연결한다. */
export default function PasswordInput({
  autoComplete = 'current-password',
}: Props) {
  const {
    register,
    formState: { errors },
  } = useFormContext();
  return (
    <div>
      <label htmlFor="password" className="block text-sm font-semibold">
        비밀번호
      </label>
      <Input
        id="password"
        type="password"
        autoComplete={autoComplete}
        aria-invalid={!!errors.password}
        aria-describedby={
          errors.password ? 'password-hint password-error' : 'password-hint'
        }
        className="mt-2"
        {...register('password')}
      />
      <p id="password-hint" className="mt-2 text-sm text-muted">
        8~20자, 영문 대·소문자와 숫자, 특수문자 포함
      </p>
      <ValidationError
        id="password-error"
        isError={!!errors.password}
        message={errors.password?.message?.toString()}
      />
    </div>
  );
}
