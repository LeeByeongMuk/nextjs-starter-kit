# Frontend Kit

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

새 Next.js 서비스를 시작하거나 기존 예제 동작을 참조하는 개발자.

## Product Purpose

공통 UI와 개발 규칙을 관리하면서 독립 앱을 생성하고 첫 기능을 개발할 수 있는 프런트엔드 킷.

## Capabilities and Constraints

- Starter는 인증·백엔드 없이 `/`에 첫 화면을 제공한다. 시작 화면의 서비스 이름을 로컬에서 미리 보고 첫 화면의 파일을 수정할 수 있다.
- CLI는 필요한 Starter·공통 UI·ESLint·TypeScript 설정과 독립 잠금 파일을 새 경로에 조립한다.
- Playground의 `/`는 `/post`로 이동한다. 게시판은 제목·본문 검색, 분류 필터, 페이지 이동과 상세 조회를 제공한다.
- Playground는 로그인과 계정 관리, 게시글 작성·수정·삭제, 에디터 및 Mock API를 제공한다. 보호 경로는 로그인 후 원래 화면으로 돌아오며 변경 요청 전에 계정을 확인한다.
- Playground 데모는 환경 파일 없이 실행하고 게시글 변경을 실행 중에만 보관한다. 모든 사용자가 데모 계정을 공유한다. 별도로 실행하는 Mock API는 게시글 변경을 저장하지 않는다.
- 두 앱의 UI 패키지는 라우팅과 인증·도메인 로직을 포함하지 않는다.

## Brand Commitments

의미별 색상과 라이트·다크 테마는 `.agents/rules/code-style/styling.md`를 따른다. 한국어 가독성, 키보드 포커스, 적절한 입력 라벨과 상태를 유지한다. Starter는 첫 화면 수정 위치와 동작을 간결하게 제공한다.

## Evidence on Hand

제품 실행과 기술의 정본은 `README.md`, 앱·패키지의 `package.json`, `.agents/rules/`다. Starter의 시작 화면은 `apps/starter/src/views/home/`, Playground 게시판은 `apps/playground/src/features/post-list/`에서 관리한다.
