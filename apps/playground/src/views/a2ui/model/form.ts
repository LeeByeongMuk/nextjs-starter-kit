import { z } from 'zod';

export const CATEGORIES = ['공지', '개발', '디자인'] as const;

export const SearchFormSchema = z.strictObject({
  keyword: z
    .string('검색어를 입력해 주세요.')
    .trim()
    .refine(value => value.length <= 40, '검색어는 40자 이내로 입력해 주세요.')
    .regex(/^[\p{L}\p{N} ]*$/u, '문자와 숫자, 공백만 입력해 주세요.'),
  category: z.enum(['전체', ...CATEGORIES], '분류를 선택해 주세요.'),
});

export type SearchFormInput = z.input<typeof SearchFormSchema>;

export const SEARCH_DEFAULT_VALUES: SearchFormInput = {
  keyword: '',
  category: '전체',
};
