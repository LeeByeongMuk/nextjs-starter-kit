import { Button, Input, ValidationError } from '@frontend-kit/ui';
import { FormProvider, useFormContext, useWatch } from 'react-hook-form';

import type { PreferencesDefinition, PreferencesInput } from '../model/form';
import { usePreferencesForm } from '../model/usePreferencesForm';

interface PreferencesFormProps {
  definition: PreferencesDefinition;
  onApply: (keyword: string) => void;
}

function Fields({ definition }: { definition: PreferencesDefinition }) {
  const {
    register,
    formState: { errors },
  } = useFormContext<PreferencesInput>();
  const scope = useWatch<PreferencesInput>({
    name: definition.keyword.when.field,
  });
  const fields = [
    { name: 'scope', ...definition.scope },
    { name: 'keyword', ...definition.keyword },
  ] as const;

  return fields.map(field => {
    if (field.type === 'text' && field.when.equals !== scope) return null;
    const error = errors[field.name];
    const props = {
      id: field.name,
      'aria-invalid': !!error,
      'aria-describedby': error ? field.name + '-error' : undefined,
      ...register(field.name),
    };

    return (
      <div key={field.name} className="min-w-0 flex-1">
        <label
          htmlFor={field.name}
          className="mb-2 block text-sm font-semibold"
        >
          {field.label}
        </label>
        {field.type === 'select' ? (
          <select
            {...props}
            autoComplete="off"
            className="min-h-12 w-full rounded border border-line bg-surface px-3 py-2 pr-9 text-ink"
          >
            {Object.entries(field.options).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        ) : (
          <Input {...props} type="text" autoComplete="off" required />
        )}
        <ValidationError
          id={field.name + '-error'}
          isError={!!error}
          message={error?.message}
        />
      </div>
    );
  });
}

/** JSON으로 설정한 필드와 표시 조건을 현재 탭의 폼에 적용한다. */
export default function PreferencesForm({
  definition,
  onApply,
}: PreferencesFormProps) {
  const { methods, handleSubmit, warning } = usePreferencesForm(
    definition,
    onApply
  );
  return (
    <FormProvider {...methods}>
      <p className="mt-2 text-sm text-muted">
        저장한 조건은 이 탭을 닫을 때까지 유지됩니다.
      </p>
      {warning && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {warning}
        </p>
      )}
      <form
        noValidate
        method="post"
        onSubmit={handleSubmit}
        className="mt-5 space-y-5"
      >
        <fieldset
          disabled={methods.formState.isLoading}
          className="flex min-w-0 flex-col gap-4 sm:flex-row"
        >
          <Fields definition={definition} />
        </fieldset>
        <Button type="submit" disabled={methods.formState.isLoading}>
          설정 저장
        </Button>
      </form>
    </FormProvider>
  );
}
