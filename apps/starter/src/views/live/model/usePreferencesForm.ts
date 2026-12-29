import { toast } from '@frontend-kit/ui';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import {
  type PreferencesDefinition,
  preferencesForm,
  type PreferencesInput,
} from './form';

const storageKey = 'live.notice-preferences.v1';

/** 현재 탭에서만 설정을 복원하며, 직접 저장하기 전에는 손상된 값도 덮어쓰지 않는다. */
export function usePreferencesForm(
  definition: PreferencesDefinition,
  onApply: (keyword: string) => void
) {
  const { schema, defaultValues } = preferencesForm(definition);
  const [warning, setWarning] = useState('');
  const methods = useForm<PreferencesInput>({
    resolver: zodResolver(schema),
    defaultValues: async () => {
      try {
        const raw = sessionStorage.getItem(storageKey);
        if (raw === null) return defaultValues;
        const saved = schema.parse(JSON.parse(raw));
        onApply(saved.keyword);
        return saved;
      } catch {
        setWarning('저장한 설정을 읽지 못했습니다. 조건을 다시 선택해 주세요.');
        return defaultValues;
      }
    },
  });

  function handleSave(values: PreferencesInput) {
    toast.dismiss();
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(values));
    } catch {
      toast.error(
        '브라우저 저장소를 사용할 수 없어 설정을 저장하지 못했습니다.'
      );
      return;
    }
    methods.reset(values);
    setWarning('');
    onApply(values.keyword);
    toast.success('이 탭에 수신 설정을 저장했습니다.');
  }

  return {
    methods,
    handleSubmit: methods.handleSubmit(handleSave, toast.dismiss),
    warning,
  };
}
