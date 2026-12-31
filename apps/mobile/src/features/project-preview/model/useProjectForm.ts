import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import {
  PROJECT_DEFAULT_VALUES,
  type ProjectFormInput,
  ProjectFormSchema,
} from './form';

/** 미리보기로 이동하기 전에 서비스 이름과 소개를 검증한다. */
export default function useProjectForm() {
  return useForm<ProjectFormInput>({
    defaultValues: PROJECT_DEFAULT_VALUES,
    resolver: zodResolver(ProjectFormSchema),
  });
}
