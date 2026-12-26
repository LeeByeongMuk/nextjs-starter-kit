# 관리자 앱 에이전트 지침

모든 답변은 한국어로 합니다. 앱의 동작과 실행 방법은 [README.md](README.md), 개발 규칙은 `.agents/rules/`를 따릅니다.

- 파일을 추가하기 전에 [FSD 규칙](.agents/rules/architecture/fsd-architecture.md)을 읽습니다. [코딩 규칙](.agents/rules/code-style/code-conventions.md)과 [스타일 규칙](.agents/rules/code-style/styling.md)을 따릅니다.
- [데이터와 라우팅](.agents/rules/architecture/data-fetching.md), [폼 검증](.agents/rules/code-style/form-patterns.md), [테스트](.agents/rules/testing/unit-testing.md), [기술 선택](.agents/rules/infra/library-decisions.md)을 함께 확인합니다.
- 기본 모드는 브라우저 저장소를 사용합니다. 선택형 API 모드는 `src/app/api`와 `src/features/session-access`를 사용합니다. `ADMIN_PASSWORD`와 선택 항목인 `ADMIN_VIEWER_PASSWORD`는 서버 프로세스에만 전달합니다. 관리자의 쓰기 권한과 공개 공지 필터는 API에서 확인합니다.
- 예제는 가상 데이터만 사용합니다. 브라우저에 노출되는 소스·저장소·환경 변수에 비밀값이나 실제 계정 정보를 넣지 않습니다.
- 사용자가 만든 변경은 보존합니다. 커밋과 푸시는 명시적인 요청이 있을 때만 합니다.

완료 전에 `npm audit`, `npm run tsc`, `npm run lint`, `npm run prettier`, `npm test -- --coverage --runInBand`, `npm run build`를 실행합니다. API 또는 화면을 바꾸면 [브라우저 테스트](README.md#브라우저-테스트)도 실행합니다. 검사 실패는 원인을 고치고 남은 오류를 보고합니다.
