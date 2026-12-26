import {
  PROJECT_NAME_DEFAULT_VALUES,
  ProjectNameFormSchema,
} from '@frontend-kit/core';

test('기본 이름을 검증해도 값이 바뀌지 않는다', () => {
  expect(ProjectNameFormSchema.parse(PROJECT_NAME_DEFAULT_VALUES)).toEqual({
    name: '새 프로젝트',
  });
});

test.each(['가', '나의 서비스', '한'.repeat(40)])(
  '앞뒤 공백을 제외한 한글 이름을 허용한다 (%s)',
  name => {
    expect(ProjectNameFormSchema.parse({ name: `  ${name}  ` })).toEqual({
      name,
    });
  }
);

test.each([
  [undefined, '서비스 이름을 입력해 주세요.'],
  ['  ', '서비스 이름을 입력해 주세요.'],
  ['한'.repeat(41), '서비스 이름은 40자 이하로 입력해 주세요.'],
])('유효하지 않은 이름의 오류를 안내한다 (%s)', (name, message) => {
  const result = ProjectNameFormSchema.safeParse({ name });
  expect(result.error?.issues).toMatchObject([{ path: ['name'], message }]);
});
