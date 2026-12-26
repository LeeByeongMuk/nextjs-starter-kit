import {
  PROJECT_NAME_DEFAULT_VALUES,
  type ProjectNameFormInput,
  ProjectNameFormSchema,
} from '@frontend-kit/core';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

/** 미리보기 입력의 초기값과 검증 스키마를 연결한다. */
export default function useProjectNameForm() {
  return useForm<ProjectNameFormInput>({
    defaultValues: PROJECT_NAME_DEFAULT_VALUES,
    resolver: zodResolver(ProjectNameFormSchema),
  });
}
