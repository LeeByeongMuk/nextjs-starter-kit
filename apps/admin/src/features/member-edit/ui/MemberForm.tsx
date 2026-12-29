import { type Member, roleLabels, statusLabels } from '@entities/member';
import { Button, Input, ValidationError } from '@frontend-kit/ui';
import { useSingleSubmit } from '@shared/lib/useSingleSubmit';
import { useId } from 'react';
import { useFormContext } from 'react-hook-form';

import type { MemberFormInput } from '../model/form';

interface FieldProps {
  name: keyof MemberFormInput;
  label: string;
}

function Field({ name, label }: FieldProps) {
  const id = useId();
  const {
    register,
    formState: { errors, isSubmitting },
  } = useFormContext<MemberFormInput>();
  const error = errors[name];
  const field = {
    ...register(name),
    id,
    'aria-invalid': !!error,
    'aria-describedby': error ? `${id}-error` : undefined,
  };
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      {name === 'name' || name === 'email' ? (
        <Input
          readOnly={isSubmitting}
          {...field}
          type={name === 'email' ? 'email' : 'text'}
          spellCheck={false}
          autoComplete="off"
        />
      ) : (
        <select
          disabled={isSubmitting}
          {...field}
          className="min-h-12 w-full rounded border border-line bg-surface pl-3 pr-9 text-ink"
        >
          {Object.entries(name === 'role' ? roleLabels : statusLabels).map(
            ([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            )
          )}
        </select>
      )}
      <ValidationError
        id={`${id}-error`}
        isError={!!error}
        message={error?.message}
      />
    </div>
  );
}

interface MemberFormProps {
  creating: boolean;
  onSave: (fields: MemberFormInput) => void;
  onClose: () => void;
}

/** 조회 전용 화면은 제출할 수 있는 폼 없이 회원 정보를 보여 준다. */
export function MemberDetails({
  member,
  onClose,
}: {
  member: Member;
  onClose: () => void;
}) {
  return (
    <div className="mt-5 space-y-4">
      <dl className="mt-5 space-y-4">
        {[
          ['이름', member.name],
          ['이메일', member.email],
          ['역할', roleLabels[member.role]],
          ['상태', statusLabels[member.status]],
        ].map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="mb-1.5 block text-sm font-semibold">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-5">
        <Button onClick={onClose}>닫기</Button>
      </div>
    </div>
  );
}

/** 회원 기본 정보와 목록에서 필터링할 역할·상태를 함께 편집한다. */
export default function MemberForm({
  creating,
  onSave,
  onClose,
}: MemberFormProps) {
  const {
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useFormContext<MemberFormInput>();
  const handleSave = useSingleSubmit(handleSubmit(onSave));

  return (
    <form noValidate onSubmit={handleSave} className="mt-5 space-y-4">
      <Field name="name" label="이름" />
      <Field name="email" label="이메일" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="role" label="역할" />
        <Field name="status" label="상태" />
      </div>
      {errors.root && (
        <p role="alert" className="text-sm text-danger">
          {errors.root.message}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-5">
        <Button variant="secondary" disabled={isSubmitting} onClick={onClose}>
          취소
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? '저장 중…' : creating ? '등록' : '저장'}
        </Button>
      </div>
    </form>
  );
}
