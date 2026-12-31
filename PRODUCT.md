# Frontend Kit

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

새 서비스를 시작하거나 운영 도구를 만드는 개발자. 백오피스 전체를 가져가거나 필터·페이지 이동·글 편집 같은 기능만 골라 재사용할 수 있어야 한다.

## Product Purpose

공통 UI와 개발 규칙을 관리하면서 독립 앱을 생성하고 첫 기능을 개발할 수 있는 프런트엔드 킷.

## Capabilities and Constraints

- Starter는 인증·백엔드 없이 `/`에 첫 화면을 제공한다. 시작 화면의 서비스 이름을 로컬에서 미리 보고 첫 화면의 파일을 수정할 수 있다.
- [Mobile](apps/mobile/PRODUCT.md)은 같은 이름 검증과 색상을 iOS·Android용 첫 화면에서 사용한다.
- Admin은 회원과 게시글을 관리하는 한국어 백오피스다. 두 목록에서 검색·복합 필터·정렬·페이지 이동·더 보기를 공유하고 URL에 조건과 상세 대상을 보존한다. 더 보기에서는 목록 끝이 보이면 다음 행을 표시한다.
- Admin은 가상 회원 등록·수정과 게시글 작성·조회·수정·삭제를 제공한다. 편집기는 선택 영역 서식과 마크다운 미리보기를 지원한다. 기본 모드에서는 같은 브라우저 출처와 패키지 이름에 변경을 저장한다. 회원 역할은 실제 접근 권한과 무관하다.
- 선택형 API 모드에서는 운영자 로그인 후 같은 서버에 연결된 브라우저들이 가상 데이터를 공유한다. 검색·정렬·필터와 페이지 조회를 서버에서 처리한다. 동시에 같은 항목을 편집해도 이전 버전으로 수정하거나 삭제할 수 없다. 서버는 로컬 개발과 미리보기용이며 재시작하면 초기화된다.
- CLI는 `next`, `admin`, `mobile` 중 하나를 선택해 해당 소스와 공통 패키지, 독립 잠금 파일을 새 경로에 조립한다.
- Playground의 `/`는 `/post`로 이동한다. 게시판은 제목·본문 검색, 분류 필터, 페이지 이동과 상세 조회를 제공한다.
- Playground는 로그인과 계정 관리, 게시글 작성·수정·삭제, 에디터 및 Mock API를 제공한다. 보호 경로는 로그인 후 원래 화면으로 돌아오며 변경 요청 전에 계정을 확인한다.
- Playground 데모는 환경 파일 없이 실행하고 게시글 변경을 실행 중에만 보관한다. 모든 사용자가 데모 계정을 공유한다. 별도로 실행하는 Mock API는 게시글 변경을 저장하지 않는다.
- 웹과 모바일은 색상과 서비스 이름 검증을 공유한다. 플랫폼별 UI 패키지는 라우팅과 인증·도메인 로직을 포함하지 않는다.

## Brand Commitments

의미별 색상과 라이트·다크 테마는 웹에서 `.agents/rules/code-style/styling.md`, 모바일에서 `.agents/rules/architecture/mobile.md`를 따른다. 한국어 가독성, 키보드 포커스, 적절한 입력 라벨과 상태를 유지한다. Starter는 첫 화면 수정 위치와 동작을 간결하게 제공한다.

## Evidence on Hand

제품 실행과 기술의 정본은 `README.md`, 앱·패키지의 `package.json`, `.agents/rules/`다. Starter의 시작 화면은 `apps/starter/src/views/home/`, Playground 게시판은 `apps/playground/src/features/post-list/`에서 관리한다. Admin의 화면은 `apps/admin/src/views/`에, 공통 목록과 편집기는 `apps/admin/src/shared/ui/`에 있다.
