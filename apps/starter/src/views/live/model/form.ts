import { z } from 'zod';

const label = z.string().regex(/\S/).max(50);
const length = z.int().min(1).max(100);

/** 정해진 선택 필드와 그 선택에 의존하는 검색어만 허용한다. */
export const PreferencesDefinitionSchema = z.strictObject({
  scope: z.strictObject({
    type: z.literal('select'),
    label,
    options: z
      .strictObject({ all: label, keyword: label })
      .refine(options => options.all !== options.keyword),
    defaultValue: z.literal('all'),
  }),
  keyword: z
    .strictObject({
      type: z.literal('text'),
      label,
      minLength: length,
      maxLength: length,
      when: z.strictObject({
        field: z.literal('scope'),
        equals: z.literal('keyword'),
      }),
      defaultValue: z.literal(''),
    })
    .refine(field => field.minLength <= field.maxLength),
});

/** 서버가 확인한 수신 설정의 필드 정의 */
export type PreferencesDefinition = z.infer<typeof PreferencesDefinitionSchema>;

/** 숨은 필드의 입력은 검사와 저장 대상에서 제외한다. */
export function preferencesForm({ scope, keyword }: PreferencesDefinition) {
  const { minLength, maxLength, when } = keyword;
  const schema = z
    .strictObject({
      scope: z.enum(['all', 'keyword'], '받을 공지를 선택해 주세요.'),
      keyword: z.string('단어를 입력해 주세요.'),
    })
    .superRefine((data, ctx) => {
      if (data[when.field] !== when.equals) return;
      const value = data.keyword.trim();
      if (!value || value.length < minLength || value.length > maxLength) {
        ctx.addIssue({
          code: 'custom',
          path: ['keyword'],
          message: `앞뒤 공백을 빼고 ${minLength}~${maxLength}자로 입력해 주세요.`,
        });
      }
    })
    .transform(data => ({
      scope: data.scope,
      keyword: data[when.field] === when.equals ? data.keyword.trim() : '',
    }));

  return {
    schema,
    defaultValues: { scope: scope.defaultValue, keyword: keyword.defaultValue },
  };
}

/** 수신 설정 폼과 현재 탭의 저장값에 공통으로 쓰는 입력 */
export type PreferencesInput = z.input<
  ReturnType<typeof preferencesForm>['schema']
>;
