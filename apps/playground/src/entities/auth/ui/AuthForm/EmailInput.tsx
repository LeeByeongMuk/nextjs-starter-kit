'use client';

import { Input, ValidationError } from '@frontend-kit/ui';
import { useFormContext } from 'react-hook-form';

interface Props {
  defaultValue?: string;
}

/** 이메일 입력과 검증 오류를 연결한다. */
export default function EmailInput({ defaultValue }: Props) {
  const {
    register,
    formState: { errors },
  } = useFormContext();
  return (
    <div>
      <label htmlFor="email" className="block text-sm font-semibold">
        이메일
      </label>
      <Input
        id="email"
        type="email"
        autoComplete="email"
        defaultValue={defaultValue || undefined}
        aria-invalid={!!errors.email}
        aria-describedby={errors.email ? 'email-error' : undefined}
        className="mt-2"
        {...register('email')}
      />
      <ValidationError
        id="email-error"
        isError={!!errors.email}
        message={errors.email?.message?.toString()}
      />
    </div>
  );
}
