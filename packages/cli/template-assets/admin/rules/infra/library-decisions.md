# 기술 선택

React Router의 Data Mode에서 주소와 조회·변경 흐름을 관리한다. Vite로 정적 파일을 빌드한다. 두 목록의 열과 정렬은 TanStack Table을 사용한다. 게시글 미리보기는 `react-markdown`과 `remark-gfm`을 사용한다. 브라우저에서만 동작하는 예제에 별도 서버나 중복 캐시를 두지 않는다.

React Hook Form과 Zod는 입력과 오류를, Tailwind CSS와 공용 UI는 색상·포커스·접근성을 담당한다. 조건부 클래스는 템플릿 리터럴과 삼항 연산자를 사용한다. 유틸리티 조합을 위한 추가 라이브러리는 도입하지 않는다.

의존성은 `package-lock.json`으로 고정한다. 변경할 때 운영·개발 의존성 전체에 `npm audit`을 실행하고 [검사 절차](../../../README.md)를 따른다.
