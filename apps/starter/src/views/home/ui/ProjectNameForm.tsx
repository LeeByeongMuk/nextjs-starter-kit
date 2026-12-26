'use client';

import type { ProjectNameFormInput } from '@frontend-kit/core';
import { Button, Input, ValidationError } from '@frontend-kit/ui';
import { useFormContext } from 'react-hook-form';

interface ProjectNameFormProps {
  onPreview: (values: ProjectNameFormInput) => void;
  onReset: () => void;
}

/** 로컬 화면에 적용할 이름을 입력한다. */
export default function ProjectNameForm({
  onPreview,
  onReset,
}: ProjectNameFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useFormContext<ProjectNameFormInput>();

  return (
    <form
      noValidate
      className="mt-6 space-y-4"
      onSubmit={handleSubmit(onPreview)}
    >
      <div>
        <label htmlFor="project-name" className="block text-sm font-semibold">
          서비스 이름
        </label>
        <Input
          id="project-name"
          type="text"
          autoComplete="off"
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? 'project-name-error' : undefined}
          className="mt-2"
          {...register('name')}
        />
        <ValidationError
          id="project-name-error"
          isError={!!errors.name}
          message={errors.name?.message}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit">미리보기 적용</Button>
        <Button variant="secondary" onClick={onReset}>
          초기화
        </Button>
      </div>
    </form>
  );
}
