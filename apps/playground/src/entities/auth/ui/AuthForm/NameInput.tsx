'use client';

import { Input, ValidationError } from '@frontend-kit/ui';
import { useFormContext } from 'react-hook-form';

interface Props {
  defaultValue?: string;
}

/** 이름 입력과 검증 오류를 연결한다. */
export default function NameInput({ defaultValue }: Props) {
  const {
    register,
    formState: { errors },
  } = useFormContext();
  return (
    <div>
      <label htmlFor="name" className="block text-sm font-semibold">
        이름
      </label>
      <Input
        id="name"
        type="text"
        autoComplete="name"
        defaultValue={defaultValue || undefined}
        aria-invalid={!!errors.name}
        aria-describedby={errors.name ? 'name-error' : undefined}
        className="mt-2"
        {...register('name')}
      />
      <ValidationError
        id="name-error"
        isError={!!errors.name}
        message={errors.name?.message?.toString()}
      />
    </div>
  );
}
