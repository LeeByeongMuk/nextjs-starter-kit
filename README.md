# Next.js 스타터 킷

자체 API에 연결하는 로그인·계정 관리·게시판 예제입니다. Next.js App Router와 Feature-Sliced Design(FSD)을 사용하며, 백엔드가 없어도 Express mock 서버로 화면을 실행할 수 있습니다. `/`는 `/post`로 이동합니다.

## 데모 바로 실행하기

Node.js와 npm 버전을 맞춘 뒤 한 터미널에서 실행합니다.

```bash
nvm install
nvm use
npm ci
npm run demo
```

[게시판](http://127.0.0.1:3000/post)에서 두 번째 페이지로 이동하거나 FAQ를 선택하고 `로그인`을 검색해 보세요. 로그인은 형식에 맞는 임의의 이메일과 비밀번호로 가능합니다. 실제 계정 정보는 입력하지 마세요.

데모는 앱과 mock API를 로컬 주소에서 함께 실행합니다. API 포트는 자동으로 배정하고 인증용 난수는 실행할 때마다 새로 만듭니다. 환경 파일을 만들거나 고칠 필요가 없습니다. 데모를 재시작하면 다시 로그인해야 합니다.

**데모 게시글은 실행 중에만 유지됩니다.** 예제 5건을 포함해 최대 30건까지 등록할 수 있습니다. 글을 작성하거나 수정·삭제하면 목록과 상세 화면에 반영됩니다. 모든 데모 사용자가 한 계정을 공유하므로 비공개 글도 다른 로그인 사용자에게 보입니다. 민감한 내용은 입력하지 마세요.

같은 작업 폴더에서 실행 중인 `npm run dev`가 있다면 먼저 종료하세요. 다른 앱이 포트를 사용 중이면 `npm run demo -- --port 3100`처럼 앱 포트를 지정하세요. Ctrl+C로 두 서버를 함께 종료합니다. mock 코드를 수정했다면 데모를 다시 실행하세요. `AGENTS.md` 끝의 두 블록은 Next.js가 관리합니다.

## 개발 환경 설정과 개별 실행

- Node.js **26.13.1 LTS** (`.nvmrc`), npm **11.20.0**
- 패키지 매니저는 npm, 재설치 기준은 `package-lock.json`입니다.

```bash
nvm install
nvm use
npm run setup
```

`npm run setup`은 `npm ci`로 의존성을 설치합니다. `.env`, `.env.local`, `.env.development`, `.env.development.local`이 모두 없으면 `.env.example`을 복사해 `.env`를 만듭니다. 기존 설정은 덮어쓰지 않습니다. 환경 파일을 직접 관리할 때는 `npm ci`만 실행해도 됩니다.

production 빌드는 `npm ci`로 빌드 의존성까지 설치한 환경에서 실행합니다. 빌드 결과를 실행하는 환경에 운영 의존성만 설치하려면 `npm ci --omit=dev`를 사용합니다. 두 설치 방식 모두 `postinstall`에서 [Toast UI 보안 패치](.agents/rules/infra/library-decisions.md#의존성-보안-패치)를 적용합니다.

`.env`의 빈 `AUTH_SECRET`에 안전하게 생성한 난수를 설정하세요. 실제 인증값은 커밋하지 않습니다. 로컬 API 주소는 `APP_API_URL=http://127.0.0.1:9090`, 앱 주소는 `AUTH_URL=http://localhost:3000`입니다.

첫 번째 터미널에서 mock API를 실행합니다.

```bash
npm run mock
```

두 번째 터미널에서 앱을 실행한 뒤 `http://localhost:3000`에 접속합니다.

```bash
npm run dev
```

로컬 앱 포트를 바꿀 때는 `npm run dev -- --port 3100`처럼 포트를 지정하고 `AUTH_URL`도 같은 주소로 맞춥니다. mock 포트를 바꿀 때는 `APP_API_PORT`와 `APP_API_URL`의 포트를 함께 바꿉니다. `npm run mock`은 셸 환경 변수, `.env.development.local`, `.env.local`, `.env.development`, `.env` 순서로 포트를 확인합니다.

Docker는 선택 사항입니다. Docker를 사용한다면 로컬 mock/dev 프로세스를 종료하고 아래 명령으로 두 서비스를 실행합니다. Compose는 컨테이너 내부 API 주소를 설정합니다. 예제 환경 파일에서 `APP_PORT`를 바꾸면 로컬 `AUTH_URL`에도 같은 포트를 사용합니다. 기존 환경 파일에 인증 주소를 직접 지정했다면 브라우저에서 접속하는 주소와 맞춰 주세요.

```bash
docker compose up --build
```

의존성을 갱신한 뒤에는 `docker compose up --build --renew-anon-volumes`로 컨테이너의 `node_modules` 볼륨도 새로 만듭니다.

AI 에이전트 스킬 설치는 `npm run setup -- --skills`로 선택할 수 있습니다. 일반 앱 실행에는 스킬 설치가 필요하지 않습니다.

## 새 서비스에 맞추기

[사이트 설정](src/shared/config/site.ts)의 `SITE_NAME`을 바꾸면 헤더, 푸터, 브라우저 탭에 함께 반영됩니다. `SITE_DESCRIPTION`은 기본 페이지 설명입니다. 각 화면의 탭 제목은 해당 `page.tsx`의 `metadata.title`에서 정합니다. 예를 들어 게시판 탭은 `게시판 | next / starter`로 표시됩니다.

## 기술 스택과 구조

| 역할 | 선택 |
| --- | --- |
| 앱·UI | Next.js 16 · React 19 · TypeScript 6 · Tailwind CSS 4 · sonner 2 |
| API·폼 | TanStack Query 5 · 자체 `fetchApi` · React Hook Form 7 · Zod 4 |
| 인증·본문 입력 | NextAuth 5 beta · Toast UI Editor |
| 테스트·개발 API | Jest 30 · Testing Library · MSW 3 · Express |

FSD 레이어는 `app → views → widgets → features → entities → shared` 순서로 의존합니다. 슬라이스 외부에서는 루트 `index.ts`의 Public API를 사용합니다. [아키텍처 규칙](.agents/rules/architecture/fsd-architecture.md)과 [라이브러리 유지·전환 결정](.agents/rules/infra/library-decisions.md)을 참고하세요. 정확한 패키지 버전은 lockfile이 결정합니다.

TypeScript 7·ESLint 10의 일괄 도입은 호환성과 마이그레이션 비용 때문에 보류합니다. NextAuth는 v5 beta를 유지하며, 안정판 확인 없이 `@latest`를 설치하지 않습니다.

## mock과 실제 API의 계약

Express 개발 서버와 Jest는 계정 API에 같은 MSW 핸들러를 사용합니다. 브라우저 Service Worker는 사용하지 않습니다. Query Devtools는 개발 환경에서만 로드합니다.

mock의 계정·토큰·게시글은 모두 **데모 데이터**입니다. 개발 서버에서는 예제 글 5건을 3건씩 나눠 표시하며 분류와 제목·본문 검색을 함께 적용합니다. 상세와 편집 화면은 선택한 글을 조회합니다. `npm run demo`는 실행마다 새 API 토큰을 만들어 로그인 시 발급하고 해당 토큰만 인정합니다. 실제 비밀번호와 작성자 권한은 검증하지 않습니다. 계정 변경은 저장하지 않습니다. 별도로 실행한 `npm run mock`과 Docker의 mock 서버에서는 인증 헤더 유무로 편집 가능 여부를 표시하고 게시글 변경도 저장하지 않습니다. 실제 서비스에서는 API 서버가 인증·인가·입력 검증을 수행해야 합니다.

실제 API에 연결하려면 서버에서 접근 가능한 `APP_API_URL`을 설정합니다. 브라우저의 TanStack Query는 기능별 서버 액션을 호출합니다. 각 액션은 API 경로와 메서드를 고정하고 허용된 입력과 화면에 필요한 응답 필드만 전달합니다. 응답은 Zod 스키마로 검증하므로 선언한 형식과 다른 응답은 오류로 처리합니다. 요청의 성공 여부는 HTTP 상태로 판정하며, 분류나 작성자 이름처럼 화면에 대체 표시가 있는 값과 화면이 쓰지 않는 값은 비어 있어도 받습니다.

프로필 수정·회원 탈퇴와 게시글 등록·수정·삭제 전에 서버 액션이 `GET /api/users`로 제출한 계정과 현재 계정이 일치하는지 확인합니다. 다른 탭에서 계정을 바꾸거나 오프라인 요청이 재개될 때 다른 계정으로 변경하는 일을 막습니다. 게시글별 권한은 API 서버에서 확인해야 합니다. 서버 전용 `fetchApi`와 API 토큰 전달 방식은 [데이터 페칭 규칙](.agents/rules/architecture/data-fetching.md)을 따릅니다.

게시글 등록·수정·삭제 요청을 보낸 화면을 떠나도 성공 알림은 표시되며 현재 화면을 유지합니다. 게시판으로 돌아와 있으면 목록을, 등록·수정한 글을 보고 있으면 상세 내용을 다시 불러옵니다. 삭제한 글의 상세는 화면 이동 전에 다시 요청하지 않습니다.

저장할 때 게시글 버전을 확인하지 않으므로 두 사람이 같은 글을 수정하면 공개 범위까지 마지막으로 저장한 값이 반영됩니다.

로그인에 성공하면 같은 출처의 복귀 주소로 이동합니다. Auth.js 세션과 API 토큰 쿠키는 로그인 시점부터 최대 30일간 유효합니다. API 토큰 쿠키 이름이 바뀌었으므로 기존 로그인 세션은 한 번 다시 로그인해야 합니다. 계정 변경을 저장하면 Auth.js가 API에서 프로필을 다시 읽어 세션에 반영합니다. 쿠키와 로그아웃 처리는 [인증 규칙](.agents/rules/architecture/auth.md)을 따릅니다.

게시글 본문은 HTML로 저장합니다. **API 서버는 저장하거나 반환하는 HTML을 정제하고 허용 태그·속성·URL 정책을 보장해야 합니다.** 폼 검증과 상세 화면에서는 DOMPurify로 이벤트 속성, 스타일, `hidden` 속성, `iframe` 등을 제거합니다. 정제 후 표시할 내용이 없는 글은 저장할 수 없고 기존 글에는 안내를 표시합니다.

새로 첨부하는 본문 이미지는 파일 한 개당 256 KiB까지 허용합니다. 작성·수정 요청은 제목·분류·공개 설정·본문을 포함한 UTF-8 JSON 전체가 384 KiB 이하여야 합니다.

## 디자인과 접근성

한국어 가독성·여백·의미별 색상·키보드 접근성 원칙을 적용합니다. teal 강조색과 제한된 본문 폭, 반응형 여백, 긴 제목·URL 줄바꿈을 사용합니다. 라이트·다크 대비, 본문 건너뛰기, 보이는 포커스, 오류·로딩·빈 결과 구분을 확인합니다. 구체적인 토큰과 화면 규칙은 [스타일 규칙](.agents/rules/code-style/styling.md)이 기준입니다.

## 디자인 스킬

[Impeccable](https://github.com/pbakaus/impeccable)을 `.agents/skills/impeccable`에 설치합니다. Claude Code는 기존 `.claude/skills` 심볼릭 링크를 통해 같은 원본을 사용합니다. 설치 후 다음 대화에서 스킬을 사용할 수 있습니다.

- 설치 버전: Impeccable 스킬 4.8.2. 모든 벤더링 스킬(Impeccable·Vercel)의 원본 커밋과 설치 CLI 버전은 `scripts/setup.mjs`에 고정되어 있습니다.
- Codex: `$impeccable critique src/views/post-list/PostListView.tsx`로 디자인을 검토하고, `$impeccable polish src/views/post-list/PostListView.tsx`로 다듬습니다.
- Claude Code: 같은 요청을 `/impeccable critique src/views/post-list/PostListView.tsx` 또는 `/impeccable polish src/views/post-list/PostListView.tsx`로 실행합니다.
- 실제 UI 변경에는 프로젝트의 FSD·Tailwind 규칙을 우선하고 데스크톱·모바일 렌더링을 확인합니다. 접근성·인터랙션 검토에는 기존 `web-design-guidelines`를 함께 사용합니다.

모든 벤더링 스킬은 Codex·Claude Code를 대상으로 `.agents/skills`에 설치합니다. 벤더링 파일은 Git에서 제외하며 `npm run setup -- --skills`로 복원합니다. 첫 실행 시 런처가 체크섬으로 검증한 플랫폼 엔진을 사용자 캐시에 내려받을 수 있습니다. 설치는 자동 실행 훅을 활성화하지 않습니다.

## CI 계약

GitHub Actions의 `build.yml`은 `.nvmrc`에 지정된 Node.js에서 단일 `check` 작업으로 `npm ci`를 한 번 실행한 뒤 전체 의존성 보안 감사·타입·ESLint·Prettier·테스트(커버리지 60%)·production build를 검증합니다. 문서만 변경한 PR은 앱 검사를 생략합니다.

`pr-policy.yml`은 브랜치 이름과 PR 제목을 검사합니다. CodeQL은 GitHub default setup으로 유지합니다.

Dependabot은 npm과 GitHub Actions를 월간 확인하고 minor·patch 업데이트를 묶습니다. npm 보안 업데이트는 별도 그룹으로 묶으며 메이저 업데이트는 개별 검토합니다. [라이브러리 결정](.agents/rules/infra/library-decisions.md)에서 보류한 TypeScript·ESLint 메이저와 Node 런타임 메이저를 따르는 `@types/node` 메이저는 버전 업데이트에서 제외합니다. 버전 업데이트 PR 상한은 npm 3개, GitHub Actions 2개입니다.

## 검증

```bash
npm run tsc
npm run lint
npm run prettier
npm test -- --runInBand
npm run build
```

Jest는 branches·functions·lines·statements 각각 **60%** 커버리지를 요구합니다. FSD 경계 규칙을 포함한 ESLint 검사는 CI를 차단합니다. 빌드한 앱은 `npm start`로 실행합니다.

릴리스 전에는 실제 브라우저에서 가입·로그인·보호 경로 복귀·계정 변경·로그아웃, 게시글 CRUD·검색·필터·페이지 이동을 확인합니다. 모바일·데스크톱, 라이트·다크, 키보드 포커스와 가로 넘침도 확인합니다. Jest의 Auth.js 모킹과 데모 API 통과가 실제 백엔드 및 배포 환경의 인증 검증을 대신하지 않습니다.

### 한글 입력 중 게시글 재조회

1. 테스트용 mock에서 같은 글의 두 번째 편집 조회(`GET /api/posts/:id/edit`)가 처음과 다른 제목과 본문을 반환하도록 준비합니다. Firefox와 Safari에서 글 수정 화면을 엽니다.
2. 한글 입력기를 켜고 본문 중간에서 한 음절을 조합합니다. 입력이 확정되거나 편집기가 포커스를 잃지 않도록, 다른 창을 클릭하지 않고 재연결을 일으킵니다. 자동화에서는 입력 전에 타이머를 예약해 편집 창에 `offline`, `online` 이벤트를 차례로 보낼 수 있습니다.
3. 건드리지 않은 제목이 새 값으로 바뀌면 재조회가 끝난 것입니다. 조합 중인 본문과 커서 위치가 그대로인지 확인합니다. 받침을 더해 음절을 완성한 뒤 저장하고, mock이 받은 `PUT /api/posts/:id`의 `contents`에 완성된 음절이 원래 위치에 한 번만 들어 있는지 확인합니다.
4. 서식 편집(WYSIWYG)과 Markdown 모드에서 각각 반복합니다.

### Docker 첫 실행

새 체크아웃에서 [개발 환경 설정과 개별 실행](#개발-환경-설정과-개별-실행)에 따라 `.env`를 준비하고 `docker compose up --build`를 실행합니다. `docker compose ps`에서 `mock-api`가 `healthy`이고 `next-js`가 실행 중인지 확인합니다. 기본 포트에서는 `http://localhost:9090/api/posts`의 게시글 제목이 `http://localhost:3000/post` 목록에도 표시돼야 합니다.

프로젝트 규칙의 원본은 [`.agents/rules/`](.agents/rules)이며 에이전트 진입점은 [`AGENTS.md`](AGENTS.md)입니다. `CLAUDE.md`·`GEMINI.md`는 이 파일을 가리킵니다.
