# Next.js 프로젝트 에이전트 지침

모든 답변은 한국어로 합니다. `.agents/rules/`는 공통 개발 규칙의 원본입니다.

- Next.js 16 App Router, React 19, TypeScript 6, Tailwind CSS 4, TanStack Query 5, React Hook Form 7 및 Zod 4을 사용합니다.
- Node.js와 npm 버전은 `.nvmrc`, `package.json`에 따르고 잠금 파일로 재설치합니다.
- 새 파일을 추가하기 전에 [FSD 아키텍처 규칙](.agents/rules/architecture/fsd-architecture.md)을 읽습니다. 레이어는 `app → views → widgets → features → entities → shared` 방향이며 슬라이스의 루트 `index.ts`만 공개합니다.
- `@frontend-kit/ui`의 웹용 Button, Input, Dialog, ConfirmDialog, Spinner, toast 및 Toaster를 재사용합니다. 서비스 이름 검증은 `@frontend-kit/core`, 의미별 색상은 `@frontend-kit/tokens`에서 관리합니다. `vendor/`의 패키지는 각 공개 API로 접근합니다.
- [코딩 컨벤션](.agents/rules/code-style/code-conventions.md), [데이터 페칭](.agents/rules/architecture/data-fetching.md), [폼 규칙](.agents/rules/code-style/form-patterns.md), [스타일링](.agents/rules/code-style/styling.md), [테스트 규칙](.agents/rules/testing/unit-testing.md)을 따릅니다. 라이브러리 도입 판단은 [선택 근거](.agents/rules/infra/library-decisions.md)를 확인합니다.
- API 키와 인증값을 저장하거나 출력하지 않습니다. 서버 전용 환경 변수를 사용하고 실제 값을 커밋하지 않습니다.

품질 게이트는 `npm audit`, `npm run tsc`, `npm run lint`, `npm run prettier`, `npm test -- --coverage --runInBand`, `npm run build`입니다. 검사 오류의 원인을 해결합니다. 작업 트리의 기존 변경을 보존하고 사용자 요청이 있을 때만 커밋·푸시합니다.
