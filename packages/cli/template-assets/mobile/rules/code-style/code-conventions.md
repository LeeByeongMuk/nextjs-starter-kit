# 모바일 코드와 입력

TypeScript의 엄격 모드를 유지한다. 화면과 컴포넌트는 `PascalCase.tsx`, 훅은 `use`로 시작하는 `camelCase.ts`로 이름 짓는다. 라우트 파일은 [Expo Router 규칙](../architecture/mobile.md)을 따른다. 주석에는 코드만으로 알기 어려운 제약을 적는다. 내보내는 선언에는 한 줄 JSDoc을 쓰고 파일 헤더와 구분선은 생략한다.

React Hook Form의 `defaultValues`를 지정한다. 서비스 이름은 `@frontend-kit/core`의 기본값과 Zod 스키마로 검증한다. 검증에 실패하면 입력을 유지하고 오류를 해당 입력란과 함께 한국어로 안내한다.

공통 버튼과 입력은 `@frontend-kit/ui-native`의 공개 API를 사용한다. 같은 패키지의 `usePalette()`로 현재 테마에 맞는 색상을 읽는다. 상태는 문구로도 구분하고 조작 요소의 역할, 이름, 사용 가능 여부를 화면 읽기 도구에 전달한다.
