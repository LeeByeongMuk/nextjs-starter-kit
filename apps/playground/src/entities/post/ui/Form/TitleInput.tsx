'use client';

import { Input, ValidationError } from '@frontend-kit/ui';
import { useFormContext } from 'react-hook-form';

/** 제목과 해당 검증 오류를 연결한다. */
export default function TitleInput() {
  const {
    register,
    formState: { errors },
  } = useFormContext();
  return (
    <div>
      <label htmlFor="title" className="block text-sm font-semibold">
        제목
      </label>
      <Input
        type="text"
        id="title"
        aria-invalid={!!errors.title}
        aria-describedby={errors.title ? 'title-error' : undefined}
        className="mt-2"
        placeholder="어떤 이야기를 나누고 싶나요?"
        {...register('title')}
      />
      <ValidationError
        id="title-error"
        isError={!!errors.title}
        message={errors.title?.message?.toString()}
      />
    </div>
  );
}
