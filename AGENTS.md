# Frontend Kit AI Agent Guide

모든 답변은 한국어로 한다. 이 파일이 AI 에이전트(Claude/Codex/Gemini) 공통 진입점이며, 상세 규칙은 `.agents/rules/**`가 단일 원본(SSOT)이다. 여기 요약과 규칙 문서가 어긋나면 규칙 문서가 이긴다.

## 워크스페이스

| 위치                         | 역할                                                                  |
| ---------------------------- | --------------------------------------------------------------------- |
| `apps/starter`               | 인증·백엔드 없이 실행되는 최소 Next.js 앱                             |
| `apps/admin`                 | 회원·게시글, 공통 탐색·마크다운 편집기가 있는 Vite 백오피스           |
| `apps/mobile`                | Expo Router 기반 iOS·Android 첫 화면 편집과 미리보기                  |
| `apps/playground`            | 인증·계정·게시판·에디터 예제와 Mock API                               |
| `packages/core`              | 서비스 이름 스키마와 기본값, 세 앱의 공개 공지 계약                   |
| `packages/tokens`            | 웹 CSS와 React Native용 의미별 라이트·다크 색상                       |
| `packages/ui`                | 웹 UI 및 의미별 Tailwind 토큰·기본 접근성 스타일 (`@frontend-kit/ui`) |
| `packages/ui-native`         | React Native 입력·동작·상태 UI와 기기 테마 훅                         |
| `packages/eslint-config`     | 기본·React·네이티브·Next.js·FSD 및 워크스페이스 경계 규칙             |
| `packages/typescript-config` | 기본·React·네이티브·Next.js·Node TypeScript 설정                      |
| `packages/cli`               | 대화형·명령행 독립 프로젝트 생성과 모바일 빌드 설정                   |

각 앱은 자기 `src/`에서 FSD를 유지하고 `package.json`으로 의존성을 선언한다. 공통 패키지는 `exports`에 공개한 API만 사용한다. 앱 간 참조, 패키지에서 앱 참조, 패키지 내부 경로를 넘나드는 상대 import는 금지한다. 루트 `package-lock.json`으로 npm workspaces 전체를 설치한다.

## 기술 스택

| 영역            | 선택                                                                                          |
| --------------- | --------------------------------------------------------------------------------------------- |
| 웹 프레임워크   | React 19.3.1 · Starter와 Playground는 Next.js 16 (App Router)                                 |
| Mobile 전용     | Expo SDK 58 · React Native 0.88.2 · React 19.3.0 · Expo Router · React Native Testing Library |
| Next.js 데이터  | TanStack Query v5 + 서버 전용 `fetchApi` 래퍼                                                 |
| Admin 전용      | Vite 8 · React Router 8 · TanStack Table 9 · Lucide · React Markdown · remark-gfm             |
| 폼              | React Hook Form 7 + Zod 4 (`defaultValues` 필수)                                              |
| 스타일          | 웹은 Tailwind CSS v4 · `@frontend-kit/ui/styles.css`, 모바일은 StyleSheet · `usePalette()`    |
| 알림·확인       | 웹은 sonner 2 · `<dialog>`, 모바일은 `@frontend-kit/ui-native`의 Toast · ConfirmDialog        |
| 언어/테스트     | TypeScript 6 · Jest 30 + RTL · Next.js에서 MSW 사용                                           |
| Playground 전용 | NextAuth v5 beta · Toast UI Editor · Express Mock API                                         |
| 실행 환경       | 기본 Node.js 26 LTS (`.nvmrc`) · Node 24.7.0 이상인 24.x와 26.x 지원                          |
| 패키지 매니저   | npm 11.20 (단일 `package-lock.json`) · Turbo 2                                                |

## 아키텍처 — Feature-Sliced Design

> 정본: `.agents/rules/architecture/fsd-architecture.md` — 새 파일을 추가하기 전에 반드시 읽는다.

- 앱 내부 레이어 순서(상→하 단방향): `app → views → widgets → features → entities → shared`
- FSD 표준 "pages" 레이어는 `views` — Next.js가 `src/app`을 라우팅에 점유하기 때문
- 같은 레이어의 슬라이스끼리 import 금지. 공유가 필요하면 한 레이어 아래로 내린다
- 슬라이스는 루트 `index.ts`(Public API)로만 노출. deep import 금지
- 슬라이스 내부 세그먼트: `ui / model / api / lib / config` (빈 것은 생략)
- Path alias는 해당 앱의 `tsconfig.json`에서 설정된 `@<layer>/*`만 사용. 슬라이스를 가로지르는 상대 import 금지

새 코드의 배치가 애매하면 fsd-architecture.md §7 결정 트리를 따르고, 그래도 애매하면 파일을 만들기 전에 사용자에게 묻는다.

## 코딩 컨벤션

FSD는 파일 위치만 정한다. 앱 내부 스타일은 주제별 규칙 문서를 따른다.

> 가로지르는 원칙 (TypeScript / 네이밍 / 에러 정책): `.agents/rules/code-style/code-conventions.md`
> 데이터 페칭 (TanStack Query, `fetchApi`): `.agents/rules/architecture/data-fetching.md`
> 폼 (React Hook Form, `defaultValues` 필수): `.agents/rules/code-style/form-patterns.md`
> Playground 인증 (NextAuth v5, deep-import 예외): `.agents/rules/architecture/auth.md`
> 스타일링 (Tailwind v4): `.agents/rules/code-style/styling.md`
> 테스팅 (Jest / RTL / MSW): `.agents/rules/testing/unit-testing.md`
> Mobile (Expo Router / React Native): `.agents/rules/architecture/mobile.md`

**주석은 최소화한다.** 코드가 보여주지 못하는 제약만 주석으로 적는다. 파일 헤더 주석 금지(export JSDoc 한 줄로 대체), 구분선·이력·"다음 줄 설명" 주석 금지 — ESLint(`comments/comment-conventions`)가 error로 강제한다 (`.agents/rules/code-style/code-conventions.md` §2.2).

라이브러리 전환/도입 판단은 `.agents/rules/infra/library-decisions.md`를 먼저 확인한다. 널리 쓰이는 라이브러리를 선택하고 실제 사용 규모와 호환성을 확인한다. 이미 기각/보류된 후보를 재제안하지 말 것. 과거 메이저 업그레이드 이력은 `.agents/rules/infra/migration-history.md`. 공통 패키지 변경은 네 앱과 세 독립 생성 앱의 소비 경로를 확인한다.

## 생성 CLI

- `npm run create`의 대화형 설정과 인자 방식은 `packages/cli/src/options.mjs`의 동일한 조합 검증을 사용한다. 옵션별로 바뀌는 파일은 `src/variants/`와 `template-assets/variants/`에 두고 패키징 허용 목록을 함께 갱신한다.
- CLI는 저장소 의존성이 없는 상태에서도 오프라인 패키징이 가능해야 한다. 설정 선택만으로 설치·로그인·빌드·배포를 실행하지 않는다. `--install`은 독립 앱의 npm 의존성만 설치한다.
- 웹에서 Tailwind CSS, CSS Modules, SCSS를 지원한다. 스타일에 맞는 선택지만 표시하고 `--ui none`이면 앱의 `src/shared/ui/controls`를 사용한다. 외부 UI 구현을 고른 경우 폼의 초기화 동작과 대화상자의 초점 이동, 닫은 뒤 복귀를 브라우저에서 확인한다.
- 모바일 스타일과 UI 조합은 `packages/cli/src/options.mjs`에서 검증한다. NativeWind와 Uniwind의 Tailwind 메이저가 다르므로 [독립 앱의 잠금 갱신 절차](.agents/rules/infra/library-decisions.md)를 따른다. 선택한 플랫폼과 배포 도구에 맞게 사용 안내와 스크립트를 함께 생성한다.
- `--notices`는 Next.js와 모바일에서만 선택하고 Admin은 API 모드에서 공개 공지를 제공한다. [데이터 연동 규칙](.agents/rules/architecture/data-fetching.md#공지-api와-화면)을 따른다. 공개 계약을 바꾸면 API 명세와 타입을 함께 갱신한다.
- `--board`는 두 클라이언트에서 `--notices`를 포함한다. Admin의 `--builder`와 `--mcp`는 각각 편집과 공개 조회에만 사용한다. Next.js의 `--assistant`와 `--openui`는 A2UI SDK를 공유하고 `--a2ui`만 검색 경로를 추가한다. `--live`만 선택해도 공지 계약은 유지한다.
- 기존 앱은 `npm run kit -- doctor <경로>`로 확인한다. 생성 기록과 프리셋은 `packages/cli/src/preset.mjs`의 허용 목록을 사용한다. `add`가 파일을 바꿀 때는 변경 전 상태를 전수 검사하고 관련 없는 파일과 편집본을 보존한다.
- 생성 경로 충돌과 취소, 패키지·로컬 실행 일치, 옵션별 독립 앱, `npm run test:recovery -w @frontend-kit/cli`를 확인한다.

## 품질 게이트 (PR-ready)

루트에서 실행한다.

```sh
npm audit       # 운영·개발 전체 의존성
npm run check:notices  # 공개 공지 API와 생성 타입 일치
npm run tsc     # 네 앱과 TypeScript 소스 패키지
npm run lint    # boundaries 및 workspace 규칙 포함
npm run prettier
npm test -- --coverage --runInBand  # 앱 및 코드 패키지, 네 지표 60%
npm run doctor:mobile  # Expo 의존성·설정·중복 모듈
npm run build   # 웹 앱 세 개와 iOS·Android 번들
```

`npm run test:surfaces`는 기본 빌드 후 워크스페이스의 예제 화면을 확인한다. 독립 앱은 `npm run test:generated -- --starter`로 기본 Next.js 첫 화면을, `npm run test:generated -- --surfaces`로 선택 기능을 확인한다. `npm run test:mcp -w @frontend-kit/admin`은 로컬 MCP 호스트와 도구를 검사한다. 공지 흐름이 바뀌면 기본 빌드와 `npm run build:admin:api`, Chromium 설치 후 `npm run test:notices`로 권한과 웹·모바일 조회 결과를 확인한다.

`boundaries/*`와 `workspace/*` 위반은 CI-blocking이다. 룰을 끄지 말고 배치를 고친다. 루트 명령은 Turbo로 해당 검사를 실행한다. CLI 생성 결과는 별도의 npm 프로젝트에서 같은 품질 기준을 충족해야 한다.

## Git 컨벤션

- **브랜치**: `^[a-z]+/[a-z0-9][a-z0-9._-]*(/[a-z0-9][a-z0-9._-]*)*$` — 소문자, 슬래시 구분 (예: `refactor/fsd-extract-entities`, `fix/post/duplicate-id`)
- **PR 제목**: 시맨틱, 소문자 subject — `<type>(<scope>): <subject>`
- **커밋**: 논리 단위별 작은 커밋. 각 커밋은 트리를 green으로 유지

## 에이전트 자산

- `.agents/rules/**` — 규칙 SSOT (이 문서가 가리키는 모든 규칙)
- `.agents/skills/` — 스킬. `fsd-refactor`(자작, 커밋됨) + Vercel·Impeccable 벤더링 스킬(gitignore, `npm run setup -- --skills`로 선택 설치)
- UI 디자인·개선에는 `impeccable`, UI 검토에는 `web-design-guidelines`를 사용한다. 프로젝트 FSD·스타일링 규칙이 우선하며 사용법은 `README.md`의 디자인 스킬 절을 따른다.
- `.claude/rules`, `.claude/skills` — `.agents/*`로 향하는 심볼릭 링크
- `.claude/agents/` — 서브에이전트 정의 (fsd-architect, feature-dev, test-writer, code-reviewer)
- `CLAUDE.md` / `GEMINI.md` — 이 파일로 향하는 심볼릭 링크

Next.js 코드를 작성하기 전에 해당 앱에서 해석되는 `next` 패키지의 `dist/docs/`에서 관련 API와 사용 중단 안내를 확인한다.

처음 클론했다면 `nvm install && nvm use` 후 루트에서 `npm ci` 또는 `npm run setup`으로 의존성을 설치한다. AI 스킬은 앱 실행에 필요하지 않다.

- `npm run dev`로 Starter를 실행한다.
- `npm run dev:mobile`로 Expo 개발 서버를 실행한다. 모바일 라우트 테스트는 `apps/mobile/tests/`에 둔다. 번들 생성과 실제 기기 실행 결과를 구분한다.
- `npm run dev:admin`으로 Admin을 실행하면 가상 데이터는 패키지 이름별로 브라우저에 저장된다. 선택형 `npm run dev:admin:api`는 서버 프로세스에만 `ADMIN_PASSWORD`를 전달한다. 실제 계정·비밀값을 사용하지 않는다. API·화면 변경 시 기본 빌드와 `npm run build:admin:api` 후 `npm run test:admin:browser`로 두 모드를 확인한다. 브라우저 준비는 [검증 절차](README.md#검증)를 따른다.
- `npm run demo`로 환경 파일 없이 Playground와 임시 API를 함께 실행한다. 포트를 지정하려면 `npm run demo -- --port 3100`을 쓴다. 종료하면 게시글 변경 사항이 사라진다.
- Playground와 mock을 따로 실행하려면 `npm run dev:playground`와 `npm run mock`을 쓴다. `npm run setup`은 Playground 개발 환경 파일이 없을 때만 `apps/playground/.env`를 만든다. 개별 실행 전에 `AUTH_SECRET`을 설정한다.
- `npm run create -- <경로> --template next`로 Starter를 생성한다. Admin과 Mobile은 각각 `--template admin`, `--template mobile`을 사용한다. 파일을 추가·이동하면 `packages/cli/scripts/assembleTemplate.mjs`의 대상별 허용 목록도 확인한다. 자세한 절차는 `README.md`를 따른다.
