import { z } from 'zod';

/** 웹과 모바일에서 미리 볼 서비스 이름을 검증한다. */
export const ProjectNameFormSchema = z.object({
  name: z
    .string('서비스 이름을 입력해 주세요.')
    .trim()
    .min(1, '서비스 이름을 입력해 주세요.')
    .refine(
      value => value.length <= 40,
      '서비스 이름은 40자 이하로 입력해 주세요.'
    ),
});

export type ProjectNameFormInput = z.input<typeof ProjectNameFormSchema>;

export const PROJECT_NAME_DEFAULT_VALUES: ProjectNameFormInput = {
  name: '새 프로젝트',
};
