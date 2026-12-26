import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { type DraftFormInput, DraftFormSchema } from './form';

/** 승인 대기 중인 초안을 편집 기준으로 사용한다. */
export default function useDraftForm(defaultValues: DraftFormInput) {
  return useForm<DraftFormInput>({
    defaultValues,
    resolver: zodResolver(DraftFormSchema),
    mode: 'onChange',
  });
}
