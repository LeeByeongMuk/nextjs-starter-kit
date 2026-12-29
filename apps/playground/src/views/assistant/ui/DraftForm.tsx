import { FormProvider, useFormContext } from 'react-hook-form';

import type { Decision } from '../api/types';
import type { DraftFormInput } from '../model/form';
import useDraftForm from '../model/useDraftForm';
import styles from './AssistantView.module.css';
import DraftPreview from './DraftPreview';

interface ReviewProps {
  busy: boolean;
  onDecide: (decision: Decision) => void;
}

function DraftForm({ busy, onDecide }: ReviewProps) {
  const {
    handleSubmit,
    register,
    formState: { errors, isSubmitting },
  } = useFormContext<DraftFormInput>();
  const approve = handleSubmit(draft => onDecide({ approved: true, draft }));

  return (
    <form
      aria-label="공지 초안 편집"
      onSubmit={event => event.preventDefault()}
    >
      <fieldset disabled={busy || isSubmitting}>
        <label htmlFor="draft-title">공지 제목</label>
        <input
          id="draft-title"
          autoComplete="off"
          aria-invalid={!!errors.title}
          aria-describedby={errors.title ? 'title-error' : undefined}
          {...register('title')}
        />
        {errors.title && (
          <p id="title-error" role="alert">
            {errors.title.message}
          </p>
        )}

        <label htmlFor="draft-body">공지 본문</label>
        <textarea
          id="draft-body"
          rows={6}
          autoComplete="off"
          aria-invalid={!!errors.body}
          aria-describedby={errors.body ? 'body-error' : undefined}
          {...register('body')}
        />
        {errors.body && (
          <p id="body-error" role="alert">
            {errors.body.message}
          </p>
        )}

        <DraftPreview />
        <div className={styles.actions}>
          <button type="button" onClick={approve} className={styles.primary}>
            승인하고 초안 저장
          </button>
          <button type="button" onClick={() => onDecide({ approved: false })}>
            거절
          </button>
        </div>
      </fieldset>
    </form>
  );
}

/** 승인 요청마다 새 편집 상태를 만들어 이전 글의 수정본을 분리한다. */
export default function DraftReview({
  draft,
  ...props
}: ReviewProps & { draft: DraftFormInput }) {
  const methods = useDraftForm(draft);

  return (
    <FormProvider {...methods}>
      <DraftForm {...props} />
    </FormProvider>
  );
}
