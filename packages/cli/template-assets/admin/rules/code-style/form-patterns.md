# 입력과 검증

React Hook Form의 `useForm`에 `defaultValues`를 명시한다. `model/form.ts`에 Zod 스키마와 기본값을 두고 폼 훅에서 `zodResolver`로 연결한다. 사용자에게 보여 줄 오류는 필드별로 한국어로 작성한다.

검색을 초기화할 때 화면의 입력과 URL 조건을 함께 갱신한다. 글 편집 시 기존 내용을 초기값으로 사용하고 저장 오류가 나면 작성 중인 Markdown을 보존한다.
