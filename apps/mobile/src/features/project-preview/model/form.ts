import {
  PROJECT_NAME_DEFAULT_VALUES,
  ProjectNameFormSchema,
} from '@frontend-kit/core';
import { z } from 'zod';

export const ProjectFormSchema = ProjectNameFormSchema.extend({
  description: z.string().trim().max(120, '소개는 120자 이하로 입력해 주세요.'),
  showDescription: z.boolean(),
});

export type ProjectFormInput = z.input<typeof ProjectFormSchema>;

export const PROJECT_DEFAULT_VALUES: ProjectFormInput = {
  ...PROJECT_NAME_DEFAULT_VALUES,
  description: '반가워요. 첫 방문을 환영합니다.',
  showDescription: true,
};
