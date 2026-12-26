import raw from '../config/preferences.json';
import { PreferencesDefinitionSchema, preferencesForm } from './form';

test.each([
  { ...raw, markup: '<p>' },
  { ...raw, scope: { ...raw.scope, type: 'html' } },
  {
    ...raw,
    scope: { ...raw.scope, options: { all: '전체', keyword: '전체' } },
  },
  {
    ...raw,
    keyword: { ...raw.keyword, when: { field: 'keyword', equals: 'keyword' } },
  },
  { ...raw, keyword: { ...raw.keyword, maxLength: 0 } },
  { ...raw, keyword: { ...raw.keyword, minLength: 30 } },
  { ...raw, keyword: { ...raw.keyword, minLength: 1.5 } },
])('허용하지 않는 필드, 조건, 제약은 폼 생성 전에 거절한다 %#', config => {
  expect(PreferencesDefinitionSchema.safeParse(config).success).toBe(false);
});

test('JSON의 길이 규칙을 따르며 숨은 조건은 저장하지 않는다', () => {
  const config = PreferencesDefinitionSchema.parse({
    ...raw,
    keyword: { ...raw.keyword, minLength: 2, maxLength: 3 },
  });
  const { schema, defaultValues } = preferencesForm(config);
  expect(schema.parse({ scope: 'all', keyword: '이전 조건' })).toEqual(
    defaultValues
  );
  for (const keyword of [' ', '한', '네글자이상']) {
    expect(schema.safeParse({ scope: 'keyword', keyword }).success).toBe(false);
  }
  expect(schema.parse({ scope: 'keyword', keyword: ' 점검 ' }).keyword).toBe(
    '점검'
  );
  expect(schema.safeParse({ scope: 'unknown', keyword: '' }).success).toBe(
    false
  );
});
