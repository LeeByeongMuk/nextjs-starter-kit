import {
  categoryLabels,
  type PostFormInput,
  statusLabels,
} from '@entities/post';
import { Button, Input, ValidationError } from '@frontend-kit/ui';
import { useSingleSubmit } from '@shared/lib/useSingleSubmit';
import { MarkdownEditor } from '@shared/ui/markdown-editor';
import { Controller, useFormContext } from 'react-hook-form';

interface PostFormProps {
  onSave: (input: PostFormInput) => void;
  onCancel: () => void;
}

const selects = [
  ['category', '분류', categoryLabels],
  ['status', '상태', statusLabels],
] as const;

/** 게시글 입력과 필드별 검증 결과 */
export default function PostForm({ onSave, onCancel }: PostFormProps) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useFormContext<PostFormInput>();
  const handleSave = useSingleSubmit(handleSubmit(onSave));

  return (
    <form noValidate onSubmit={handleSave} className="mt-6 space-y-5">
      <div>
        <label htmlFor="title" className="mb-2 block text-sm font-semibold">
          제목
        </label>
        <Input
          id="title"
          readOnly={isSubmitting}
          autoComplete="off"
          {...register('title')}
          aria-invalid={!!errors.title}
          aria-describedby={errors.title && 'title-error'}
          placeholder="게시글 제목"
        />
        <ValidationError
          id="title-error"
          isError={!!errors.title}
          message={errors.title?.message}
        />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        {selects.map(([name, label, options]) => (
          <div key={name} className="min-w-0">
            <label htmlFor={name} className="mb-2 block text-sm font-semibold">
              {label}
            </label>
            <select
              disabled={isSubmitting}
              {...register(name)}
              id={name}
              className="min-h-12 w-full rounded border border-line bg-surface px-3 py-2 text-ink"
              aria-invalid={!!errors[name]}
              aria-describedby={errors[name] && name + '-error'}
            >
              {Object.entries(options).map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
            <ValidationError
              id={name + '-error'}
              isError={!!errors[name]}
              message={errors[name]?.message}
            />
          </div>
        ))}
      </div>
      <div>
        <Controller
          control={control}
          name="body"
          render={({ field }) => (
            <MarkdownEditor
              {...field}
              label="본문"
              readOnly={isSubmitting}
              errorId={errors.body && 'body-error'}
            />
          )}
        />
        <ValidationError
          id="body-error"
          isError={!!errors.body}
          message={errors.body?.message}
        />
      </div>
      {errors.root?.save && (
        <p role="alert" className="text-sm text-danger">
          {errors.root.save.message}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          취소
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? '저장 중…' : '저장'}
        </Button>
      </div>
    </form>
  );
}
