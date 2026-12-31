# Frontend Kit

Next.js 웹 서비스, React 백오피스, Expo 모바일 앱을 각각 독립 프로젝트로 만들 수 있습니다. 세 템플릿 모두 인증과 API 서버 없이 시작할 수 있습니다. 계정 관리와 Mock API 예제는 Playground에서 확인하세요.

## 실행 환경과 설치

- 기본 개발 환경과 Docker는 Node.js **26.13.1 LTS** (`.nvmrc`), npm **11.20.0**입니다.
- 지원 범위는 **Node.js 24.7.0 이상인 24.x와 26.x**입니다. Admin API에서 쓰는 [Node의 `crypto.argon2`](https://nodejs.org/docs/latest-v24.x/api/crypto.html#cryptoargon2algorithm-parameters-callback)가 24.7.0에 추가됐습니다.
- npm workspaces와 Turbo를 사용하며 정확한 패키지 버전은 루트 `package-lock.json`이 결정합니다.

```bash
nvm install
nvm use
npm ci
```

다른 지원 버전에서 `npm --version`이 11.20.x가 아니면 nvm에서 사용할 Node를 선택한 뒤 `npm install --global npm@11.20.0`을 실행하고 `npm ci`를 진행하세요. Node 버전마다 동봉된 npm이 다릅니다.

이 설치로 네 앱과 일곱 패키지가 연결됩니다. 일반 설치와 `npm ci --omit=dev` 모두 Playground의 [Toast UI 보안 패치](.agents/rules/infra/library-decisions.md#의존성-보안-패치)를 검증합니다. 프로덕션 빌드에는 전체 개발 의존성이 필요합니다. AI 에이전트 스킬은 `npm run setup -- --skills`로 선택 설치할 수 있습니다.

## 모바일 앱 실행

```bash
npm run doctor:mobile
npm run dev:mobile
```

첫 명령은 Expo 설정과 설치된 패키지의 호환성을 확인합니다. 두 번째 명령으로 개발 서버를 시작한 뒤 터미널의 QR 코드를 SDK 58과 호환되는 Expo Go에서 열거나 준비된 시뮬레이터를 사용하세요. 개발 서버를 종료하려면 Ctrl+C를 누르세요.

1. **서비스 이름**과 **소개**를 입력하고 **첫 화면 미리보기**를 누르세요. **미리보기에 소개 표시**를 끄면 이름만 표시됩니다.
2. **다시 편집**을 누르거나 뒤로 가면 입력한 내용이 남습니다. **초기화**를 취소하거나 확인해 보세요. 앱을 다시 시작하면 기본값으로 돌아갑니다.
3. 편집 화면은 `apps/mobile/src/views/home/`, 미리보기는 `apps/mobile/src/views/preview/`에서 바꿀 수 있습니다. 개발 빌드에서는 `frontendkit://preview`로 직접 열 수도 있습니다. 별도 앱으로 배포하기 전에는 `app.json`의 이름과 URL 스킴을 프로젝트에 맞게 정하세요.

기기 없이도 `npm run build -w @frontend-kit/mobile`로 iOS·Android용 JavaScript 번들과 자산을 `apps/mobile/build/ios`와 `apps/mobile/build/android`에 내보낼 수 있습니다. 컴퓨터에서 설치용 앱을 직접 빌드하거나 시뮬레이터·에뮬레이터를 실행할 때는 플랫폼별 개발 도구가 필요합니다.

## 백오피스 실행

```bash
npm run dev:admin
```

터미널에 표시된 주소를 여세요. 기본 주소는 [localhost:5173](http://localhost:5173)입니다. 처음에는 **가상 회원 24명**이 보입니다. 왼쪽 메뉴 또는 모바일 상단 메뉴에서 게시글 관리로 이동할 수 있습니다.

| 해볼 일 | 동작과 예제 | 재사용할 코드 (`apps/admin/src/` 기준) |
| --- | --- | --- |
| 회원 관리 | [조건을 적용한 명단](http://localhost:5173/members?q=kim&role=editor&status=active)에서 회원을 열어 역할·상태를 바꾸거나 가상 회원을 등록하세요. | `views/members`, `features/member-edit`, `entities/member` |
| 게시글 관리 | [게시글 목록](http://localhost:5173/posts)에서 제목·본문·작성자를 검색하고 분류와 상태를 고르세요. 제목을 누르면 내용을 읽고 수정하거나 삭제할 수 있습니다. | `views/posts`, `views/post-editor`, `features/post-edit`, `features/post-delete`, `entities/post` |
| 편집기 | [글쓰기](http://localhost:5173/posts/new)에서 본문을 선택하고 굵게, 인용, 목록 등 서식을 적용한 뒤 마크다운 미리보기를 여세요. | `shared/ui/markdown-editor` |
| 필터와 정렬 | 검색어를 입력하고 Enter를 누르세요. 필터는 즉시 적용됩니다. 열 제목을 눌러 오름차순·내림차순·기본 순서를 전환합니다. | `shared/ui/data-list`의 `DataList`와 `model/useListRows.ts` |
| 페이지 이동과 지연 표시 | 한 페이지에 8행을 보여 줍니다. [더 보기](http://localhost:5173/posts?mode=more)에서는 스크롤로 끝에 도달하면 다음 8행을 붙입니다. 자동 감지를 지원하지 않는 브라우저에서는 버튼을 누르세요. | `shared/ui/data-list/ui/PageControls.tsx` |

다른 목록을 만들 때는 `DataList`에 데이터, 검색할 문자열을 반환하는 함수, 필터 선택지와 표의 열을 전달하세요. 검색어·필터·정렬·페이지·선택한 항목은 URL에 남습니다. 기본 모드에서 회원과 게시글의 변경 내용은 브라우저의 같은 출처와 패키지 이름을 기준으로 `localStorage`에 저장됩니다. **예제 초기화**는 이 앱에서 변경한 두 목록을 지웁니다. 실제 개인정보나 비밀값은 입력하지 마세요.

편집 화면과 마크다운 모듈은 필요한 시점에 내려받습니다. 로컬 저장소를 교체하려면 `shared/lib/collection.ts`와 두 도메인의 읽기·저장 함수를 확인하세요.

`npm run build` 후 `npm run start:admin`으로 미리 볼 수 있습니다. 정적 호스팅에는 `apps/admin/build/`를 배포하세요. `/posts/new`처럼 하위 경로를 직접 열어도 동작하도록 실제 파일 이외의 앱 경로를 `index.html`로 연결하세요.

### 로그인과 서버 페이지네이션 사용하기

같은 관리자 앱을 로컬 API와 함께 실행할 수 있습니다. Bash나 Zsh에서 아래 블록을 실행하고 테스트 전용 비밀번호를 12~128자로 입력하세요. 입력한 값은 화면에 표시되지 않습니다.

```bash
(
  printf '테스트 전용 비밀번호를 입력하세요\n'
  read -rs ADMIN_PASSWORD
  ADMIN_PASSWORD="$ADMIN_PASSWORD" npm run dev:admin:api
)
```

터미널에 표시된 `127.0.0.1` 주소를 열고 방금 입력한 비밀번호로 로그인하세요. 다른 브라우저에서 같은 주소로 로그인한 뒤 회원을 추가하고 첫 화면을 새로고침하면 두 창에서 같은 변경을 볼 수 있습니다. `/posts?mode=more&page=2`를 열면 두 번의 요청으로 최대 16건을 표시합니다.

- **예제 서버**는 관리자와 선택 사항인 조회 전용 사용자를 구분합니다. 비밀번호가 없거나 형식이 맞지 않으면 시작하지 않습니다. 세션은 로그인 후 30분 동안 유효하며, 로그아웃하면 같은 세션을 쓰는 탭에서도 관리 화면이 닫힙니다. 서버가 즉시 폐기한 세션의 쿠키는 브라우저에 남아 있어도 다시 로그인하는 데 쓸 수 없습니다.
- **게시글 초안**은 세션이 만료되거나 다른 탭에서 로그아웃하면 현재 탭의 메모리에 잠시 남습니다. 같은 서버에 관리자로 다시 로그인하면 해당 글의 입력값을 복원합니다. 이 탭에서 직접 로그아웃하거나 새로고침하면 초안은 사라집니다.
- **데이터**는 실행 중인 서버의 메모리에만 보관합니다. 서버를 재시작하면 세션과 변경 사항이 초기화됩니다. 브라우저 모드의 예제는 그대로 남습니다.
- **연동 위치**는 `src/app/api`의 서버, `src/features/session-access`의 인증 화면과 `src/entities/*/api`의 요청 함수입니다. [목록·상세·저장 API 계약](packages/cli/template-assets/admin/rules/architecture/data-fetching.md)을 참고하세요. 빌드 결과로 확인하려면 `npm run build:admin:api` 후 위 블록의 명령을 `npm run start:admin:api`로 바꾸세요.
- **사용 범위**는 신뢰하는 로컬 환경의 개발과 미리보기입니다. 외부에 공개하거나 실제 계정·개인정보를 넣지 마세요. 실서비스에서는 별도 인증과 권한 검사, HTTPS, 영구 저장소를 구성하세요.

### 조회 전용 계정과 공개 공지

조회 전용으로도 로그인하려면 다음처럼 두 비밀번호를 다르게 지정하세요. 관리자와 조회 전용 사용자 모두 관리 화면에서 회원 정보와 저장한 초안을 볼 수 있습니다. 조회 전용 사용자의 등록·수정·삭제 요청은 서버가 `403`으로 거절합니다. 저장하지 않은 편집 내용은 관리자만 복원할 수 있습니다.

```bash
(
  printf '관리자 테스트 비밀번호를 입력하세요 (12~128자)\n'
  read -rs ADMIN_PASSWORD
  printf '\n조회 전용 테스트 비밀번호를 입력하세요 (12~128자)\n'
  read -rs ADMIN_VIEWER_PASSWORD
  export ADMIN_PASSWORD ADMIN_VIEWER_PASSWORD
  npm run dev:admin:api
)
```

1. 관리자로 로그인하고 **게시글 관리 → 게시글 작성**에서 분류를 **공지**, 상태를 **게시 중**으로 정한 뒤 저장하세요. 초안과 다른 분류의 글은 공개되지 않습니다.
2. Admin 서버를 켜 둔 채 다른 터미널에서 아래 명령 중 원하는 앱을 실행하세요. 서버가 다른 포트에서 실행됐다면 `5173`을 해당 번호로 바꾸세요. 두 앱을 모두 실행할 때는 터미널을 나누세요.
3. 첫 화면에서 **공지사항**을 열고 등록한 글을 확인하세요. 웹에서는 [공지 목록](http://localhost:3000/notices)으로 바로 이동할 수도 있습니다. 글을 고치거나 삭제한 뒤 목록을 새로고침하면 변경을 확인할 수 있습니다.

```bash
APP_API_URL=http://127.0.0.1:5173 npm run dev
EXPO_PUBLIC_NOTICE_API_URL=http://127.0.0.1:5173 npm run dev:mobile
```

Admin API는 로컬 컴퓨터에서만 열립니다. iOS 시뮬레이터에서는 위 주소를 사용하고, Android 기기나 에뮬레이터에서는 개발 컴퓨터에서 `adb reverse tcp:5173 tcp:5173`을 먼저 실행하세요. 모바일 주소는 앱에 포함되므로 공개 가능한 원점만 지정하세요. 연결 설정이 없어도 첫 화면과 이름 미리보기는 동작합니다.

로그인 없이 `GET /api/notices?page=1`로 목록을, `GET /api/notices/글ID`로 상세를 읽을 수 있습니다. 두 앱은 내용을 일반 텍스트로 표시하며 HTML과 마크다운 문법을 실행하지 않습니다. [공개 API 명세](docs/contracts/notices.openapi.json)와 [TypeScript 타입](docs/contracts/notices.d.ts)은 `@frontend-kit/core/notices`에서 생성합니다. 스키마를 바꾼 뒤 `npm run generate:notices`로 두 파일을 갱신하세요.

**공지 홈**을 열면 [웹 화면](http://localhost:3000/board)과 Expo의 `/board`에서 공지 배너, 안내문, 최근 글, 내부 링크를 같은 순서로 봅니다. 공지 서버가 없으면 기본 구성을 미리 보고, 연결하면 `GET /api/board`가 반환한 게시본과 공개 요약을 표시합니다. 목록에서 제목을 선택하면 본문이 열립니다. 화면을 갱신하려면 **새로고침**을 누르세요.

### 공지 홈 편집과 버전 복원

1. Admin의 **공지 홈**을 여세요. 기본 모드는 이 브라우저에만 저장합니다. 두 앱에 게시하려면 API 모드에서 관리자로 로그인하세요. 조회 전용 계정에서는 게시된 구성만 보입니다.
2. 오른쪽 미리보기로 배너·공지 목록·본문·링크를 끌어 넣거나 **추가** 버튼을 누르세요. **편집할 블록**에서 항목을 고른 뒤 키보드로 내용을 고치고 위아래로 옮길 수 있습니다. 데스크톱과 모바일 너비를 전환해 확인하세요.
3. **임시 저장**은 관리자용 초안만 바꿉니다. **게시 → 게시하기**를 선택한 뒤 웹과 모바일의 **공지 홈**에서 **새로고침**을 누르세요. 서버를 다시 시작하면 예제 데이터가 초기화됩니다.
4. **게시 이력**에는 최근 10개 버전이 남습니다. **복원**하면 현재 초안이 교체되며, 다시 게시할 때까지 공개 화면은 유지됩니다. 다른 탭에서 먼저 저장했다면 필요한 내용을 복사한 뒤 **최신 구성**을 누르세요.

API 모드에서 세션이 만료되면 같은 탭에서 같은 관리자로 다시 로그인하세요. 편집 중이던 구성은 메모리에만 보관하며, 새로고침하거나 직접 로그아웃하면 복구되지 않습니다. 그 사이 서버의 버전이 바뀌면 원본을 덮어쓰지 않도록 저장과 게시를 차단합니다.

공개 여부를 자동으로 확인할 때는 공지 API의 상태 코드를 읽으세요. 없는 글과 비공개 글은 API에서 `404`를 반환합니다. Next.js가 로딩 화면을 먼저 보낸 경우 상세 페이지는 HTTP `200`을 유지하면서 찾을 수 없다는 안내와 `noindex`를 표시합니다.

### MCP Apps에서 공개 공지 검색

```sh
npm run mcp:host -w @frontend-kit/admin
```

터미널의 로컬 주소를 열고 **고객센터**를 검색해 보세요. 제목을 누르면 같은 화면에서 본문을 읽을 수 있습니다. 호스트는 임시 공개 API를 함께 실행하며 종료하면 데이터가 사라집니다. [MCP 서버와 호스트 안내](apps/admin/mcp/README.md)에서 실행 중인 Admin API 연결법과 두 조회 도구의 입력을 확인하세요.

## Starter 실행

```bash
npm run dev
```

`http://localhost:3000`에서 인증·API 서버 없이 시작 화면을 볼 수 있습니다. `apps/starter/src/views/home/ui/HomeView.tsx`에서 첫 화면을 수정합니다. 빌드한 Starter는 `npm start`로 실행합니다.

### 공지 알림과 수신 조건

첫 화면의 **공지 알림** 또는 [알림 화면](http://localhost:3000/live)을 여세요. 별도 설정이 없으면 예시 공지 두 건이 5초 간격으로 도착합니다. **받을 공지**에서 제목 조건을 선택하고 ‘점검’을 저장하세요. 설정은 현재 탭에서만 유지됩니다.

- 서버에 `APP_API_URL`을 지정하면 공개 공지 첫 페이지를 연결마다 5초 간격으로 확인합니다. 수정하거나 게시를 취소하면 열린 화면에 반영됩니다. 조회에 실패하면 이전 내용을 숨기고 재시도합니다.
- `/api/live`는 서버 전송 이벤트(SSE)로 최신 목록을 전달합니다. 재연결하면 그 시점의 목록으로 동기화합니다. 연결이 끊긴 동안의 변경 이력과 기기 푸시는 제공하지 않습니다.
- `LIVE_NOTIFICATIONS=false`는 스트림을, `LIVE_PREFERENCES=false`는 조건 설정 폼을 끕니다. 두 값은 서버에서 읽습니다. 생략하거나 `true`로 설정하면 켜지고 그 밖의 값은 해당 기능만 차단합니다. 설정을 바꾸면 서버를 다시 시작하세요.
- 폼은 [수신 조건 정의](apps/starter/src/views/live/config/preferences.json)를 읽어 필드와 표시 조건을 정합니다. 단어 길이 제한을 바꾸면 저장된 값도 다시 검증합니다.

## 새 서비스 생성

Node와 npm을 준비한 뒤 저장소 루트에서 아래 명령을 실행하세요. 이 경로는 전체 워크스페이스를 설치하기 전에도 사용할 수 있습니다.

```bash
npm run create
```

1. 앱 이름과 상위 폴더를 입력하세요. 기본 상위 폴더는 이 저장소의 바깥인 `..`입니다.
2. 웹 서비스, 관리자 또는 모바일 중 하나를 고르고 추천 설정이나 직접 설정을 선택하세요. [저장한 프리셋](#기존-앱-관리와-설정-재사용)을 불러올 수도 있습니다. 방향키로 이동하고 복수 선택은 Space, 확정은 Enter를 사용하세요.
3. 필요한 개발 도구와 설치 여부를 확인하세요. 설정을 수정하거나 취소할 수 있습니다. 최종 확인 전에는 앱 폴더를 만들지 않습니다.
4. 생성한 폴더로 이동하세요. 설치를 생략했다면 `npm ci`를 실행하고, 개발 서버는 `npm run dev`로 시작하세요.

`npm run setup`은 킷을 개발할 때 사용하는 전체 저장소 설치 명령입니다. CI에서는 아래처럼 경로와 `--template`을 전달하세요. 기본은 파일만 생성하며 `--install`을 붙이면 생성 앱에서 `npm ci`를 실행합니다. 설치 실패 후에는 같은 앱 폴더에서 `npm ci`를 다시 실행하세요. `--dry-run`은 선택과 환경을 먼저 보여 주고 `npm run create -- --help`는 옵션 목록을 출력합니다.

- Next.js와 Admin에서 `--style tailwind`(기본), `--style css-modules`, `--style scss` 중 하나를 선택합니다. 모듈 방식을 고르면 각 컴포넌트 옆에 스타일 파일이 생기고 Tailwind 설정이 빠집니다. SCSS를 선택한 앱에만 Sass가 설치됩니다.
- `--ui kit`는 기본 공통 UI를 유지합니다. `--ui none`을 고르면 컴포넌트를 앱의 `src/shared/ui/controls`에서 관리합니다. 두 방식 모두 세 가지 스타일을 지원합니다.
- `--style tailwind`에서 `--ui shadcn`은 Radix 기반 shadcn/ui 소스와 `components.json`을, `--ui mui`는 Material UI와 스타일 설정을 연결합니다. 두 구성 모두 예제 화면에서 버튼, 입력, 대화상자를 사용합니다.
- 같은 Tailwind 구성에서 `--ui antd`는 Ant Design의 컴포넌트와 테마, 제어 입력을, `--ui base`는 Base UI의 스타일 없는 컴포넌트에 킷의 토큰과 초점 스타일을 연결합니다.
- Next.js에서는 기본 Turbopack과 `--bundler webpack` 중 선택합니다.
- 모바일에서는 `--style stylesheet`(기본), `nativewind`, `uniwind`와 `--ui kit`(기본), `paper`, `reusables`, `none`을 고릅니다. React Native Reusables는 NativeWind 또는 Uniwind와 사용하세요. 나머지 UI는 세 스타일과 모두 호환됩니다.
- 모바일은 `--platforms ios,android`, `--display-name`, `--bundle-id`, `--android-package`, `--scheme`으로 구성합니다. 배포 전 예시 식별자를 실제 등록한 값으로 변경하세요.
- `--delivery xcode,gradle,fastlane,eas`에서 사용할 도구를 쉼표로 연결합니다. Xcode는 iOS, Gradle은 Android에서만 선택할 수 있습니다. EAS는 `--eas local,cloud`로 두 환경을 같이 준비할 수 있고 기본은 클라우드입니다. [EAS 로컬 빌드](https://docs.expo.dev/build-reference/local-builds/)로 iOS를 빌드할 때는 Fastlane이 필요합니다.
- `fastlane`을 고르면 배포 도구 버전을 고정한 Gemfile과 플랫폼별 Fastfile을 추가합니다. 앱의 `bundle install`과 `npm run fastlane:ios:build` 등은 생성 후 실행하세요. `beta`와 `release`는 명시한 산출물만 전송하고 자동 심사 요청 및 공개는 하지 않습니다. EAS 로컬 단독 선택 시 별도의 Fastfile은 만들지 않습니다.
- 필요한 도구는 진단만 합니다. 빌드, 업로드 및 공개는 앱 생성 시 실행되지 않습니다. 전용 명령과 자격 정보 준비 방법은 생성한 README에 있습니다.

```bash
npm run create -- ../phone --template mobile --platforms ios \
  --delivery xcode,fastlane,eas --eas local,cloud --bundle-id com.example.phone \
  --display-name '모바일 서비스' --scheme myphone --dry-run

npm run create -- ../shop --template next --bundler webpack --style scss
npm run create -- ../console --template admin --style css-modules --ui none
npm run create -- ../store --template next --ui shadcn
npm run create -- ../ops --template admin --ui mui
npm run create -- ../office --template admin --ui antd
npm run create -- ../portal --template next --ui base --a2ui
```

독립 프로젝트는 아래처럼 저장소 밖에 생성하세요. `apps/*`나 `packages/*` 안에 만들면 npm이 상위 워크스페이스의 잠금 파일을 사용할 수 있습니다.

### 로컬 패키지로 npm create 확인하기

저장소 밖에서 생성 명령을 미리 사용하려면 아래 순서로 비공개 패키지를 설치하세요. `frontend-kit-preview`는 이 임시 폴더에서만 사용하는 이름입니다. 공개된 패키지를 받지 않도록 설치와 실행에 `--offline`을 유지하세요.

```sh
preview=$(mktemp -d)
npm run pack:initializer -- "$preview"
cd "$preview"
mkdir runner
cd runner
printf '%s\n' '{"private":true}' > package.json
npm install --offline --ignore-scripts --no-save --no-package-lock ../create-frontend-kit-preview-1.0.0.tgz
npm create --offline frontend-kit-preview -- ../demo --template next
npm exec --offline -- frontend-kit doctor ../demo
```

마지막 명령으로 필수 파일과 잠금 파일을 확인합니다. 관리자와 모바일은 새 경로와 함께 `--template admin` 또는 `--template mobile`을 사용하세요. `npm create --offline frontend-kit-preview`만 실행하면 대화형으로 선택할 수 있습니다. 오프라인의 기본값은 **나중에 설치**입니다. 예제 앱은 임시 폴더에 만들어지므로 계속 개발할 때는 처음부터 보관할 경로를 지정하세요.

앱 의존성은 초기화 패키지에 포함되지 않습니다. 네트워크를 사용할 수 있을 때 위 예제의 `runner`에서 다음 명령을 실행하세요.

```sh
cd ../demo
npm ci
npm run dev
```

### 여러 기능을 함께 설치하기

`npm run create`에서 **직접 설정 → 추가 기능**으로 이동한 뒤 필요한 항목을 Space로 선택하고 Enter로 확정하세요. 추천 설정으로 만들면 아래 화면과 전용 SDK는 설치하지 않습니다. Admin의 공개 공지와 게시된 공지 홈 읽기 API는 기본 제공됩니다.

| 옵션 | 사용할 수 있는 앱 | 생성 후 확인할 위치 |
| --- | --- | --- |
| `--notices` | Next.js, 모바일 | [공지 목록과 상세](#조회-전용-계정과-공개-공지) |
| `--board` | Next.js, 모바일 | `/board`에서 공지 홈과 목록·상세를 함께 사용합니다. `--notices`가 포함됩니다. |
| `--builder` | Admin | [공지 홈 편집과 버전 복원](#공지-홈-편집과-버전-복원)에서 `/board`를 엽니다. |
| `--mcp` | Admin | [MCP 도구와 로컬 호스트](#mcp-apps에서-공개-공지-검색)를 `npm run mcp:host`로 실행합니다. |
| `--a2ui` | Next.js, Admin | `/a2ui`에서 [게시글을 검색](#a2ui-게시글-검색)합니다. |
| `--assistant` | Next.js | `/assistant`에서 [공지 초안을 검토](#ag-ui로-공지-초안-검토)합니다. |
| `--openui` | Next.js | `/openui`에서 [OpenUI와 A2UI를 비교](#openui와-a2ui-비교)합니다. |
| `--live` | Next.js | `/live`에서 [공지 알림과 수신 조건](#공지-알림과-수신-조건)을 설정합니다. 목록과 상세는 필요할 때 따로 선택하세요. |

다음 예시는 공지를 편집하는 관리자와 같은 구성을 읽는 웹·모바일 앱을 만듭니다.

```sh
npm run create -- ../notice-admin --template admin --builder --mcp --a2ui
npm run create -- ../notice-web --template next --board --live --assistant --openui
npm run create -- ../notice-app --template mobile --board
```

각 폴더에서 `npm ci`를 실행하세요. 먼저 관리자 앱을 API 모드로 시작하고 [웹과 모바일의 서버 주소](#조회-전용-계정과-공개-공지)를 설정하세요. 관리자가 새 구성을 게시한 뒤 두 앱에서 **공지 홈 → 새로고침**으로 결과를 확인할 수 있습니다. `--assistant`와 `--openui`는 A2UI SDK를 공유합니다. 게시글 검색 메뉴가 필요하면 `--a2ui`도 선택하세요.

### 기존 앱 관리와 설정 재사용

생성한 앱에는 선택한 설정을 기록한 `.frontend-kit.json`이 있습니다. 이 파일도 앱과 함께 버전 관리하세요. 아래 명령은 킷 저장소에서 실행합니다. 압축 패키지에서는 `npm run kit --` 부분을 `frontend-kit`으로 바꾸세요.

```sh
npm run create -- ../events --template next --style scss
npm run kit -- doctor ../events
npm run kit -- add ../events a2ui --dry-run
npm run kit -- add ../events a2ui
npm run kit -- preset save ../events ../team.json
npm run create -- ../support --preset ../team.json
```

- `doctor`는 필요한 도구와 선택한 스타일·UI·배포 파일, 앱의 패키지와 잠금 파일을 확인합니다. 실패하면 항목 앞에 `!`를 표시하고 종료 코드 1을 반환합니다. 설치 전 `node_modules`가 없는 상태는 안내만 합니다. 앱의 스크립트나 설치 명령을 실행하지 않습니다.
- `add`에는 [선택 기능](#여러-기능을-함께-설치하기)이나 모바일 빌드 도구를 앞의 `--` 없이 쉼표로 연결하세요. 예를 들어 `npm run kit -- add ../events board,live,assistant --dry-run`으로 추가할 화면과 변경 파일을 확인하고 `--dry-run`을 빼고 적용합니다. 패키지 잠금이 바뀌면 앱 폴더에서 `npm ci`를 실행하세요.
- `preset save`는 새 JSON 파일에 앱 종류와 재사용할 선택만 저장합니다. 경로·이름·URL 스킴·플랫폼 식별자·설치 여부와 환경 파일은 포함하지 않습니다. 대화형으로 만들려면 `npm run create`에서 **저장한 프리셋 불러오기**를 선택하세요.

CI나 에이전트에서 진단할 때는 `--json`을 붙이세요. npm이 명령을 함께 출력하지 않도록 `--silent`를 사용합니다.

```sh
npm run --silent kit -- doctor ../events --json
```

표준 출력에 JSON 한 줄이 나옵니다. `version`은 `1`, `template`은 앱 종류, `ok`는 전체 통과 여부입니다. `checks`의 각 항목에서 `id`와 `status`(`pass`, `fail`, `info`)를 읽으세요. `fail`이 하나라도 있으면 종료 코드가 1입니다. `label`과 선택 항목인 `hint`는 사람이 읽는 안내입니다.

- `env.`로 시작하는 항목은 이 컴퓨터에서 확인한 개발 도구입니다. 예를 들어 `env.xcode`가 실패하면 iOS를 빌드할 환경을 확인하세요.
- `project.files`, `project.dependencies`, `project.scripts`가 실패하면 `items`에 복구할 상대 경로, 패키지 또는 명령 이름이 나옵니다. `project.modules`가 `info`이면 아직 의존성을 설치하지 않은 상태입니다.
- 인자 오류(`doctor.usage`)나 생성 기록 오류(`project.metadata`)는 `template`이 `null`입니다. 앱 경로·이름·모바일 식별자·스크립트 본문은 보고서에 포함하지 않습니다.

파일 변경 계획은 `create`, `add`, `adopt`에 `--dry-run --json`을 붙여 확인하세요. 예를 들어 새 앱의 파일과 기존 앱에 기능을 추가할 때의 변경 범위를 따로 확인할 수 있습니다.

```sh
npm run --silent create -- ../preview --template next --board --dry-run --json
npm run --silent kit -- add ../events live --dry-run --json
```

성공한 계획에는 `version`(`1`), `command`, `ok`, `template`, `files`, `requiresInstall`이 있습니다. `files`의 `path`는 앱 기준 상대 경로이고 `action`은 `create` 또는 `update`입니다. 이미 적용한 내용은 목록에 나오지 않습니다. `requiresInstall`은 잠금 파일을 생성하거나 변경해 적용 후 `npm ci`가 필요한지 나타냅니다.

미리보기 중에는 앱 파일을 쓰거나 설치하지 않습니다. `--dry-run`을 빠뜨리거나 `--install`을 함께 지정하면 `plan.usage`로 종료합니다. 다른 오류도 종료 코드 1과 `ok: false`를 반환합니다. `issue`가 `plan.input`이면 경로와 옵션·생성 기록, `plan.template`이면 템플릿 준비, `plan.conflict`이면 기존 파일을 확인하세요. 자세한 설명은 `--dry-run`을 유지하고 `--json`만 빼서 확인합니다. 계획은 실행 시점의 파일을 기준으로 하므로 적용할 때도 원본을 다시 확인합니다.

모바일 도구는 여러 개를 함께 추가할 수 있습니다. EAS 모드도 기존 선택과 합칩니다. 앱의 표시 이름과 식별자는 새 앱을 만들 때 지정하세요.

```sh
npm run create -- ../field-app --template mobile --platforms ios --delivery xcode
npm run kit -- add ../field-app fastlane,eas --eas local,cloud
npm run kit -- preset save ../field-app ../ios-team.json
npm run create -- ../field-two --preset ../ios-team.json --bundle-id com.example.fieldtwo
```

생성 기록이 없는 이전 앱은 `npm run kit -- adopt ../my-service --template next --dry-run`에 원래 생성 옵션을 붙이세요. 현재 킷으로 만든 `package.json`, `package-lock.json`, `.nvmrc`와 모바일의 `app.json`이 일치하고 선택 기능의 진입 파일이 모두 확인되면 `--dry-run`을 빼고 생성 기록만 추가할 수 있습니다.

공개 공지를 사용하는 Next.js 앱은 `src/shared/lib/api.ts`, Admin은 `src/app/api/index.ts`가 필요합니다. `doctor`, `add`, `adopt`에서 누락된 경로가 나오면 원래 파일을 복구한 뒤 다시 실행하세요.

직전 공지 예제 버전(`70d4b11`)의 기본 설정이 남아 있으면 `add`는 공지 코드와 경계 설정도 갱신합니다. Base UI를 쓰면 WebKit에서 대화상자의 초점 이동 방향을 읽을 수 있도록 `vendor/ui/src/Dialog.tsx`도 갱신합니다. 변경할 파일에 직접 수정한 내용이 있으면 적용 전에 멈춥니다.

기존 Webpack 또는 Admin 앱에 A2UI 호환 파일이 없으면 `npm run kit -- add ../my-service a2ui --dry-run`으로 번들러 설정과 함께 추가할 파일을 확인하세요.

`doctor`와 `add`는 실행 중인 킷의 템플릿을 기준으로 검사합니다. 예를 들어 공개 공지 API가 추가되기 전에 만든 Admin은 `@frontend-kit/core`가 없어 검사에서 멈춥니다. 모바일 빌드 도구를 더할 때는 새 도구가 함께 쓰는 `scripts/delivery.mjs`, `scripts/check-native.mjs`, `scripts/release.gradle`도 현재 킷의 원본과 같아야 합니다. 이때는 앱을 만든 버전의 CLI를 사용하세요. 새 템플릿으로 옮기려면 생성 기록이 있는 앱에서 `preset save`로 설정을 저장하고 위 예시처럼 **새 폴더**에 생성해 변경점을 비교하세요. 프리셋에는 기존 앱에서 직접 수정한 코드가 포함되지 않습니다.

기능 추가 중에는 대상 앱에서 다른 작업을 잠시 멈추세요. CLI는 필요한 파일을 모두 검사한 다음 기존 파일을 임시로 보관하고 한 파일씩 교체합니다. 생성 명령과 겹치지 않는 npm 스크립트는 유지합니다. 수정할 파일에 다른 편집 내용이 있거나 링크·경로 충돌이 있으면 중단합니다. 이런 경우 같은 설정의 새 앱을 별도 폴더에 생성해 변경점을 비교하세요. 하드 링크를 지원하는 볼륨이 필요합니다. 오류가 나면 쓴 파일을 되돌리고, 다른 편집이 감지되면 원본 보관 위치를 알려 줍니다. 프로세스를 강제로 종료했다면 앱 안에 남은 `.frontend-kit-…` 폴더에서 `.original`로 끝나는 파일을 확인한 다음 재시도하세요. 원본 이름의 `/`는 `%2F`로 표시됩니다.

### A2UI 게시글 검색

`npm run demo`로 실행한 Playground 또는 `--a2ui`를 선택해 생성한 앱에서 `/a2ui` 페이지를 여세요. 제목에 ‘배포’를 입력하고 분류를 ‘개발’로 바꾼 뒤 검색하면 한 건이 표시됩니다. **A2UI 메시지와 이벤트 보기**를 펼쳐 처음 화면을 만든 JSON과 검색 이벤트, 응답을 비교할 수 있습니다.

이 예제는 [A2UI](https://a2ui.org/)의 React 렌더러로 검색 카드와 결과 표를 표시합니다. 브라우저 안에서 예시 게시글 다섯 건을 검색하며 외부 모델이나 API 키는 필요하지 않습니다. 입력과 메시지 형식은 [검색 화면의 모델](apps/playground/src/views/a2ui/model/messages.ts)에서, 표시할 컴포넌트는 [카탈로그](apps/playground/src/views/a2ui/ui/catalog.tsx)에서 확인하세요.

A2UI를 사용하는 독립 Admin과 Webpack 앱은 `scripts/a2ui-zod.cjs`를 빌드에 연결합니다. SDK의 두 모듈에서 [Zod 4에서 제거된 `ZodEffects`](https://zod.dev/v4/changelog#drops-zodeffects)를 참조할 때 생성자가 있는지 먼저 확인합니다. 예제의 표는 검증한 검색 결과를 직접 구독합니다. 현재 [SDK와 Zod 조합](.agents/rules/infra/library-decisions.md#버전-채택-정책)에서는 자동 바인딩이나 `formatNumber` 같은 카탈로그 함수를 사용하지 마세요. [SDK 이슈](https://github.com/a2ui-project/a2ui/issues/4941)는 닫혔지만 `@a2ui/web_core` 0.19.1이 요구하는 Zod 3은 [보안 공지](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)의 영향 범위에 있습니다.

### AG-UI로 공지 초안 검토

Playground의 **공지 초안** 메뉴에서 원본을 고르고 **초안 작성**을 누르세요. 모의 에이전트가 검토를 요청하면 제목과 본문을 수정하고 A2UI 미리보기를 확인하세요. **승인하고 초안 저장**을 눌러야 현재 탭에 저장됩니다. 새로고침해도 유지되며 탭을 닫으면 사라집니다. 공지 서버에는 전송하지 않습니다.

저장에 실패하면 초안이 화면에 남습니다. **다시 저장**을 누르거나 내용을 복사하세요. **저장하지 않은 초안 버리기**에서 취소하면 검토한 내용이 유지됩니다. 버리기를 확정하거나 페이지를 새로고침하면 저장하지 못한 내용은 사라집니다.

**작성 중단**, **거절**, **오류 재현**을 시도한 다음 **AG-UI 실행 기록**을 펼쳐 보세요. [모의 응답](apps/playground/src/views/assistant/api/mockAgent.ts)을 브라우저에서 생성하므로 외부 모델과 계정 없이 실행할 수 있습니다.

#### 선택 사항 · 로컬 모델로 초안 작성

같은 화면에서 로컬 Ollama가 만든 공지를 검토할 수 있습니다. `ollama list`에서 `gemma3:4b` 또는 `qwen2.5:7b`를 먼저 확인하세요. 아래는 로컬 모델을 이미 설치한 경우의 예입니다. 데모가 모델을 내려받거나 실행 중인 서버 설정을 바꾸지는 않습니다.

1. 별도 터미널에서 [클라우드 기능을 끈 Ollama](https://docs.ollama.com/faq#how-do-i-disable-ollamas-cloud-features)를 실행하세요. 사용하지 않는 포트를 고르세요.
   ```sh
   OLLAMA_NO_CLOUD=1 OLLAMA_HOST=127.0.0.1:11435 ollama serve
   ```
2. 킷 루트에서 모델과 포트를 지정하세요. `--ollama-port`를 생략하면 `11434`를 사용합니다.
   ```sh
   npm run demo -- --port 3100 --draft-model gemma3:4b --ollama-port 11435
   ```
3. [공지 초안 도우미](http://127.0.0.1:3100/assistant)에서 모델 이름과 원본을 확인하고 **초안 작성**을 누르세요. 브라우저는 원문 번호만 보내고 개발 서버가 내장 예시의 제목과 본문 한 건을 로컬 모델에 보냅니다. 모델 응답과 원문을 대조하세요. 편집한 값과 승인·거절은 탭에서 처리합니다. **오류 재현**에는 모델을 사용하지 않습니다.

한 번에 한 건만 요청할 수 있습니다. 실행 중단 시 추론 요청을 취소하고 늦은 응답을 버립니다. 서버가 꺼져 있거나 모델을 확인할 수 없을 때, 60초 안에 끝나지 않을 때, [응답 형식](https://docs.ollama.com/capabilities/structured-outputs)이 다를 때는 초안을 열지 않습니다. 모델과 포트를 확인한 뒤 다시 시도하세요. `Ctrl+C`로 직접 시작한 두 서버를 종료할 수 있습니다.

기본 `npm run demo`와 프로덕션 빌드에서는 모의 실행을 사용합니다. `--assistant`를 선택한 독립 Next.js 앱은 생성된 README의 **공지 초안**에서 개발 서버 실행 예를 확인하세요.

### OpenUI와 A2UI 비교

Playground의 **OpenUI** 메뉴를 열면 같은 글 세 건을 150ms마다 64바이트씩 보냅니다. 표에서 두 형식의 UTF-8 크기와 첫 글·전체 글이 보일 때까지의 시간을 확인하세요. 제목을 눌러 본문을 연 다음 **측정 방법과 입력 원문**을 펼치면 각 형식의 입력과 이벤트를 볼 수 있습니다.

- **중단**은 현재 상태를 유지합니다. **다시 실행**으로 처음부터 시작하거나 **오류 재현**으로 허용하지 않은 삭제 요청이 차단되는지 확인하세요.
- 시간은 모의 전송과 현재 브라우저의 처리 시간을 포함합니다. 외부 모델 호출과 실제 네트워크는 측정하지 않습니다.
- 지정한 npm 버전과 저장소의 `allowScripts` 설정을 사용하세요. 이 설정은 OpenUI의 설치 통계 스크립트를 차단합니다. 예제는 개발자 도구를 외부에서 불러오지 않습니다.

### Expo 모바일 앱

로컬 iOS 빌드를 선택하면 생성 전과 `doctor`에서 활성 Xcode의 iOS SDK와 초기 설정 상태를 확인합니다. 경고가 표시되면 Xcode 앱에서 구성 요소를 확인하고 **Settings → Locations → Command Line Tools**에 사용할 Xcode를 지정하세요. 진단 과정에서는 구성 요소를 설치하거나 라이선스에 동의하지 않습니다.

```sh
npm run create -- ../field --template mobile --style nativewind --ui reusables
npm run create -- ../staff --template mobile --style uniwind --ui paper \
  --delivery xcode,gradle,fastlane,eas --eas local,cloud
```

StyleSheet는 React Native 기본 스타일을 씁니다. NativeWind는 Tailwind CSS 3, Uniwind는 Tailwind CSS 4 기반으로 Metro에서 스타일을 변환합니다. `paper`는 React Native Paper의 테마와 입력 요소를, `reusables`는 앱에 맞춘 React Native Reusables 버튼과 입력 소스를 사용합니다. `none`은 앱의 `src/shared/ui/controls`에 기본 컨트롤을 둡니다.

```bash
npm run create -- ../my-mobile --template mobile
cd ../my-mobile
npm ci
npm run doctor
npm run dev
```

생성 명령은 프로젝트 이름과 Expo 식별자를 새 경로에 맞추고, 앱 아이콘처럼 텍스트가 아닌 파일의 원본 바이트를 보존합니다. [모바일 프로젝트 안내](packages/cli/template-assets/mobile/README.md)에서 파일 위치와 검증 절차를 확인하세요.

### 회원·게시글 백오피스

```bash
npm run create -- ../my-admin --template admin
cd ../my-admin
npm ci
npm run dev
```

독립 앱의 서버 모드는 [관리자 프로젝트 안내](packages/cli/template-assets/admin/README.md)에 따라 `npm run dev:api`로 실행하세요.

### Next.js 서비스

```bash
npm run create -- ../my-service --template next
cd ../my-service
npm ci
npm run dev
```

생성한 앱은 자기 `package-lock.json`과 `vendor/`의 UI·ESLint·TypeScript 설정으로 설치됩니다. 공통 패키지의 소스는 생성 시점의 킷을 기준으로 조립되므로 이후에는 생성 앱에서 직접 수정하고 독립적으로 버전 관리합니다. `create`는 기존 경로나 심볼릭 링크를 덮어쓰지 않습니다.

CLI를 패키징하여 다른 환경에 전달하려면 `npm pack -w @frontend-kit/cli`로 만든 tarball을 사용합니다. 패키징 과정은 현재 잠금 버전으로 독립 템플릿을 조립합니다. 완성된 파일을 `packages/cli/template.json`으로 연결합니다. 연결 직후 중단되어 전용 `.pack-…` 디렉터리에 임시 이름까지 남아도 다시 실행할 수 있습니다.

하드 링크를 지원하지 않는 볼륨에서는 별도 Node.js 프로세스가 새 파일에 복사합니다. 패키징이 중단되면 같은 조립본으로 다시 실행하세요. 이전 형식의 조립본도 현재 템플릿과 일치하는지 확인합니다. 새 파일은 추가 모드로만 씁니다. 중단된 파일은 파일 번호와 조립본을 대조해 별도로 보관하고 위치를 출력합니다. 복사 프로세스까지 강제로 종료되어 파일 번호를 기록하지 못했거나, 내용이 다르거나, 다른 링크이면 원본을 보존하고 중단합니다. 파일을 다른 곳에 보관한 뒤 다시 실행하세요.

패키징 중에는 생성 경로를 동시에 편집하지 마세요. 충돌이 확인되면 패키징을 멈춥니다. 쓰기 직전의 편집분을 분리할 때는 합쳐진 파일도 별도로 보관합니다. 파일이 더 짧아져 쓰기 순서를 확인해야 하면 Linux에서는 열린 파일의 위치 정보를, macOS에서는 설치된 경우에만 시스템 Perl을 사용합니다. 위치를 확인할 수 없고 어느 부분이 편집본인지 불분명하면 파일을 그대로 남깁니다. FAT32처럼 파일 번호를 재사용하고 시각 정밀도가 낮은 환경에서는 새 파일의 번호와 생성 시각, 내용까지 중단된 파일과 같으면 구분할 수 없습니다. 이런 부분 파일도 삭제하지 않고 표시된 경로에 보관합니다.

```bash
npm exec --package ./frontend-kit-cli-1.0.0.tgz -- frontend-kit create ../my-service --template next
npm exec --package ./frontend-kit-cli-1.0.0.tgz -- frontend-kit create ../my-admin --template admin
npm exec --package ./frontend-kit-cli-1.0.0.tgz -- frontend-kit create ../my-mobile --template mobile
```

## Playground 데모

설치 후 루트에서 다음 명령을 실행하면 Playground와 mock API가 함께 시작됩니다. 환경 파일 없이 실행할 수 있습니다.

```bash
npm run demo
```

[게시판](http://127.0.0.1:3000/post)에서 두 번째 페이지로 이동하거나 FAQ를 선택하고 `로그인`을 검색해 보세요. 임의의 이메일 주소와 대문자·소문자·숫자·특수문자(`#?!@$%^&*-`)를 각각 포함한 8~20자 비밀번호로 로그인할 수 있습니다. **실제 계정 정보나 민감한 글은 입력하지 마세요.** 모든 데모 사용자가 한 계정을 공유하므로 비공개 글도 로그인한 다른 사용자에게 보입니다.

글을 작성·수정·삭제하면 목록과 상세에 반영됩니다. 예제 5건을 포함해 최대 30건까지 저장할 수 있습니다. 실행할 때마다 로컬 API 포트를 자동으로 배정하고 인증용 난수와 API 토큰을 새로 만듭니다. **데모를 종료하면 게시글 변경 사항이 사라집니다.** 다시 시작하면 재로그인이 필요합니다.

같은 작업 폴더에서 `npm run dev:playground`가 실행 중이라면 먼저 종료하세요. Starter 등에서 3000 포트를 사용 중이면 `npm run demo -- --port 3100`으로 실행하고 [3100 포트의 게시판](http://127.0.0.1:3100/post)을 여세요. Ctrl+C로 두 서버를 함께 종료합니다. mock 코드 변경은 데모를 재시작해야 반영됩니다.

## Playground 개별 실행

Playground의 `/`는 `/post`로 이동합니다. 개발 서버와 API를 따로 실행할 때는 Playground의 환경 파일을 준비하세요.

```bash
npm run setup
```

`npm run setup`은 `npm ci`를 실행합니다. `apps/playground/` 안에 `.env`, `.env.local`, `.env.development`, `.env.development.local`이 모두 없으면 루트 `.env.example`을 복사해 `apps/playground/.env`를 만듭니다. 기존 설정은 덮어쓰지 않습니다. 이미 설치했다면 환경 파일이 없을 때만 `cp .env.example apps/playground/.env`로 직접 준비해도 됩니다.

Playground 환경 파일의 빈 `AUTH_SECRET`에 안전하게 생성한 난수를 설정하세요. 실제 인증값은 커밋하지 않습니다. 로컬 API 주소는 `APP_API_URL=http://127.0.0.1:9090`, 앱 주소는 `AUTH_URL=http://localhost:3000`입니다.

첫 번째 터미널에서 mock API를 실행합니다.

```bash
npm run mock
```

두 번째 터미널에서 앱을 실행합니다. Starter가 기본 3000 포트를 사용 중이면 먼저 종료하거나 Playground의 실행 포트·`AUTH_URL`을 같은 값으로 맞춥니다.

```bash
npm run dev:playground
```

기본 접속 주소는 `http://localhost:3000`입니다. 앱 포트를 바꿀 때는 `npm run dev:playground -- --port 3100`처럼 지정하고 `AUTH_URL`에도 같은 포트를 사용하세요. mock 포트를 바꿀 때는 `APP_API_PORT`와 `APP_API_URL`의 포트를 함께 바꾸세요. `npm run mock`은 셸 환경 변수, Playground의 `.env.development.local`, `.env.local`, `.env.development`, `.env` 순서로 포트를 확인합니다. 빌드한 Playground는 `npm run start:playground`로 실행합니다.

운영 빌드에서는 API 토큰 쿠키에 `Secure`를 설정합니다. [일부 WebKit 환경](https://bugs.webkit.org/show_bug.cgi?id=232088)에서는 `http://localhost`나 `http://127.0.0.1`에서 이 쿠키를 저장하지 않아 로그인 후 다시 로그인 화면으로 돌아올 수 있습니다. 로컬에서 로그인 흐름을 확인할 때는 [Playground 데모](#playground-데모)를 사용하세요. 운영 빌드의 인증은 HTTPS에서 확인하세요.

[Playground 사이트 설정](apps/playground/src/shared/config/site.ts)의 `SITE_NAME`을 바꾸면 헤더, 푸터, 브라우저 탭에 함께 반영됩니다. `SITE_DESCRIPTION`은 기본 페이지 설명입니다. 각 화면의 탭 제목은 해당 `page.tsx`의 `metadata.title`에서 정합니다.

Docker는 선택 사항입니다. `apps/playground/.env`를 준비하고 로컬 데모와 mock/dev 프로세스를 종료한 뒤 아래 명령으로 Playground와 Mock API를 실행합니다. Compose는 컨테이너 내부 API 주소를 설정합니다. `.env`의 `APP_PORT`를 변경하면 `AUTH_URL`도 브라우저 접속 주소에 맞춰야 합니다.

```bash
docker compose --env-file apps/playground/.env up --build
```

브라우저에서 [Docker로 실행한 게시판](http://localhost:3000/post)을 여세요. `APP_PORT`를 변경했다면 주소의 포트도 바꾸세요. Mock API가 정상인데 게시글 목록이 계속 로딩 중이면 주소에 `localhost`를 사용했는지 확인하세요. 데모에서 쓰는 `127.0.0.1`로 접속하면 개발 서버가 일부 요청을 차단할 수 있습니다.

의존성을 갱신한 뒤에는 `docker compose --env-file apps/playground/.env up --build --renew-anon-volumes`로 컨테이너의 `node_modules` 볼륨도 새로 만듭니다.

## 기술 스택과 구조

| 위치 | 역할 |
| --- | --- |
| `apps/starter` | Next.js 16 · React 19 · TypeScript 6 · Tailwind CSS 4, TanStack Query, React Hook Form 7 · Zod 4, Jest 30 · RTL · MSW |
| `apps/playground` | 위 공통 스택과 NextAuth 5 beta · Toast UI Editor · Express Mock API |
| `apps/admin` | React 19 · Vite 8 · React Router 8 · Tailwind CSS 4 · Lucide · TanStack Table 9 · React Hook Form 7 · Zod 4 · React Markdown · remark-gfm · Jest 30 · RTL · Playwright |
| `apps/mobile` | Expo SDK 58 · Expo Router · React Native 0.88 · React Hook Form 7 · Zod 4 · Jest 30 · React Native Testing Library |
| `packages/core` | Starter와 Mobile의 서비스 이름 스키마와 기본값 |
| `packages/tokens` | 웹 CSS와 네이티브 컴포넌트가 공유하는 라이트·다크 팔레트 |
| `packages/ui` | 웹용 Button, Input, Dialog, ConfirmDialog, toast, Toaster, Spinner 및 공통 스타일 |
| `packages/ui-native` | 네이티브 버튼, 입력, 체크박스, 확인창, 알림, 로딩 표시와 테마 훅 |
| `packages/eslint-config` | 기본·웹 React·네이티브·Next.js·FSD 및 워크스페이스 경계 설정 |
| `packages/typescript-config` | 기본·웹 React·네이티브·Next.js·Node TypeScript 설정 |
| `packages/cli` | `next`, `admin`, `mobile`별 소스와 독립 잠금 파일 생성 |

웹은 React와 React DOM 19.3.1을 사용합니다. 모바일은 [Expo SDK 58의 호환 버전](https://github.com/expo/expo/blob/sdk-58/packages/expo/bundledNativeModules.json)인 React 19.3.0과 React Native 0.88.2를 사용합니다. 앱마다 하나의 React를 사용하도록 모노레포 설치와 앱별 테스트 설정을 맞췄습니다.

각 앱의 `src/`에서 FSD 레이어는 `app → views → widgets → features → entities → shared` 순서로 의존합니다. 슬라이스 외부에서는 루트 `index.ts`의 Public API를 사용합니다. 패키지 공개 API는 `package.json`의 `exports`를 기준으로 합니다. [아키텍처 규칙](.agents/rules/architecture/fsd-architecture.md), [라이브러리 유지·전환 결정](.agents/rules/infra/library-decisions.md), [최신화 범위와 검증 기록](docs/workflows/starter-modernization/brief.md)을 참고하세요.

Starter와 Playground를 분리한 이유와 독립 앱을 검증한 방법은 [Frontend Kit 1차 전환 계획과 검증 기록](docs/workflows/frontend-kit-migration/brief.md)에서 확인하세요.

TypeScript 7·ESLint 10의 일괄 도입은 호환성과 마이그레이션 비용 때문에 보류합니다. Playground의 NextAuth는 v5 beta를 유지하며, 안정판 확인 없이 `@latest`를 설치하지 않습니다.

## Playground mock과 실제 API의 계약

Express 개발 서버와 Jest는 계정 API에 같은 MSW 핸들러를 사용합니다. 브라우저 Service Worker는 사용하지 않습니다. Query Devtools는 개발 환경에서만 로드합니다.

개발 서버는 예제 글 5건을 한 페이지에 3건씩 표시합니다. 분류와 제목·본문 검색을 함께 적용하며 상세와 편집 화면에서는 선택한 글을 조회합니다.

| 실행 방식 | 인증과 게시글 변경 |
| --- | --- |
| `npm run demo` | 실행 시 만든 토큰을 로그인할 때 발급하고 그 토큰만 인정합니다. 게시글 변경을 메모리에 저장합니다. |
| `npm run mock` 또는 Docker | 인증 헤더 유무로 편집 가능 여부를 표시합니다. 변경 요청에는 고정 응답을 반환하고 게시글을 저장하지 않습니다. |

두 방식 모두 계정 변경을 저장하지 않으며 실제 비밀번호나 작성자 권한을 검증하지 않습니다. 실제 서비스에서는 API 서버가 인증·인가·입력 검증을 수행해야 합니다.

### API 요청과 로그인

서버에서 접근 가능한 `APP_API_URL`을 설정합니다. 브라우저의 TanStack Query는 기능별 서버 액션을 호출합니다. 각 액션은 API 경로와 메서드를 고정하고 허용된 입력과 화면에 필요한 응답 필드만 전달합니다. 요청의 성공 여부는 HTTP 상태로 판단하고, 필요한 응답 필드는 Zod 스키마로 검증합니다. 분류나 작성자 이름처럼 화면에 대체 표시가 있는 값은 비어 있어도 받습니다. Playground의 `fetchApi`는 GET 응답 본문을 받기까지 최대 15초를 기다립니다. 변경 요청에는 시간 제한과 자동 재시도를 두지 않습니다.

이메일 로그인과 가입 직후 자동 로그인은 같은 절차를 사용합니다. 로그인 응답과 새 API 토큰으로 조회한 프로필의 회원 식별자가 일치해야 로그인에 성공합니다. 로그인 후 같은 출처의 복귀 주소로 이동합니다. Auth.js 세션과 API 토큰 쿠키는 로그인 시점부터 최대 30일간 유효합니다. 이전 이름의 API 토큰 쿠키를 쓰던 사용자는 다시 로그인해야 합니다. 프로필 갱신 시 계정이 달라지거나 API가 401·403을 반환하면 세션을 종료합니다. 일시적인 조회 실패는 다음 세션 요청에서 재시도합니다. 쿠키와 로그아웃 처리는 [인증 규칙](.agents/rules/architecture/auth.md)을 따릅니다.

프로필 수정·회원 탈퇴와 게시글 등록·수정·삭제 전에 서버 액션이 `GET /api/users`로 제출한 계정과 현재 API 토큰의 계정을 대조합니다. 다른 탭에서 계정을 바꾸거나 오프라인 요청이 재개될 때 다른 계정으로 변경하는 일을 막습니다. 게시글별 권한은 API 서버에서 확인해야 합니다. 자세한 요청 정책은 [데이터 페칭 규칙](.agents/rules/architecture/data-fetching.md)을 따릅니다.

### 게시글 저장과 표시

게시글 변경 요청을 보낸 화면을 떠나도 성공 알림은 표시되며 현재 화면을 유지합니다. 게시판으로 돌아와 있으면 목록을, 등록·수정한 글을 보고 있으면 상세 내용을 다시 불러옵니다. 삭제한 글의 상세는 다시 요청하지 않습니다.

오프라인에서 삭제를 확정하면 해당 글에서 연결을 기다린다는 안내를 볼 수 있습니다. 이 탭에서 다른 글로 이동해도 연결이 돌아오면 삭제 요청을 보냅니다. 삭제가 끝나기 전에 같은 글로 돌아오면 진행 상태를 표시하고, 삭제에 실패하면 다시 수정하거나 삭제할 수 있습니다.

저장 시 글의 버전을 확인하지 않으므로 같은 글을 여러 사람이 수정하면 공개 범위까지 마지막으로 저장한 값이 반영됩니다.

게시글 본문은 HTML로 저장합니다. **API 서버는 저장하거나 반환하는 HTML을 정제하고 허용 태그·속성·URL 정책을 보장해야 합니다.** 폼 검증과 상세 화면에서는 DOMPurify로 이벤트 속성, 스타일, `hidden` 속성, `iframe` 등을 제거합니다. 정제 후 표시할 내용이 없는 글은 저장할 수 없고 기존 글에는 안내를 표시합니다.

새로 첨부하는 본문 이미지는 파일 한 개당 256 KiB까지 허용합니다. 작성·수정 요청은 제목·분류·공개 설정·본문을 포함한 UTF-8 JSON 전체가 384 KiB 이하여야 합니다.

## 디자인과 접근성

한국어 가독성·여백·의미별 색상·키보드 접근성 원칙을 적용합니다. teal 강조색과 제한된 본문 폭, 반응형 여백, 긴 제목·URL 줄바꿈을 사용합니다. 라이트·다크 대비, 본문 건너뛰기, 보이는 포커스, 오류·로딩·빈 결과 구분을 확인합니다. 구체적인 토큰과 화면 규칙은 [스타일 규칙](.agents/rules/code-style/styling.md)이 기준입니다.

## 디자인 스킬

[Impeccable](https://github.com/pbakaus/impeccable)을 `.agents/skills/impeccable`에 설치합니다. Claude Code는 기존 `.claude/skills` 심볼릭 링크를 통해 같은 원본을 사용합니다. 설치 후 다음 대화에서 스킬을 사용할 수 있습니다.

- 설치 버전: Impeccable 스킬 4.8.2. 모든 벤더링 스킬(Impeccable·Vercel)의 원본 커밋과 설치 CLI 버전은 `scripts/setup.mjs`에 고정되어 있습니다.
- Codex: `$impeccable critique apps/playground/src/views/post-list/PostListView.tsx`로 디자인을 검토하고, `$impeccable polish apps/playground/src/views/post-list/PostListView.tsx`로 다듬습니다.
- Claude Code: 같은 요청을 `/impeccable critique apps/playground/src/views/post-list/PostListView.tsx` 또는 `/impeccable polish apps/playground/src/views/post-list/PostListView.tsx`로 실행합니다.
- 실제 UI 변경에는 프로젝트의 FSD·Tailwind 규칙을 우선하고 데스크톱·모바일 렌더링을 확인합니다. 접근성·인터랙션 검토에는 기존 `web-design-guidelines`를 함께 사용합니다.

모든 벤더링 스킬은 Codex·Claude Code를 대상으로 `.agents/skills`에 설치합니다. 벤더링 파일은 Git에서 제외하며 `npm run setup -- --skills`로 복원합니다. 첫 실행 시 런처가 체크섬으로 검증한 플랫폼 엔진을 사용자 캐시에 내려받을 수 있습니다. 설치는 자동 실행 훅을 활성화하지 않습니다.

## CI 계약

GitHub Actions의 `build.yml`은 Node 24.7.0, 최신 24.x, `.nvmrc`의 26에서 npm 11.20.0으로 검사합니다. 버전마다 워크스페이스와 독립 프로젝트를 따로 검증합니다.

- 워크스페이스는 전체 의존성 감사·타입·ESLint·Prettier·테스트·Expo 진단·웹 빌드·모바일 번들을 검사합니다. Admin의 두 모드와 공개 공지 계약, 웹과 모바일의 조회 결과도 확인합니다.
- 로컬 CLI와 패키징한 CLI로 `next`, `admin`, `mobile`을 생성해 파일을 대조하고 각 독립 앱의 품질 검사를 실행합니다.
- `npm run test:initializer`는 빈 캐시로 [로컬 초기화 패키지](#로컬-패키지로-npm-create-확인하기)를 설치하고 생성 파일의 내용과 실행 권한, 각 앱의 오프라인 설치 계획을 비교합니다.
- A2UI를 켠 Next.js와 Admin, NativeWind와 Uniwind를 고른 모바일 프로젝트도 각각 패키지와 대조하고 오프라인 설치 계획과 잠금 파일을 검사합니다.
- 저장소와 압축 CLI의 `add` 적용 전후, 반복 실행, 저장한 프리셋으로 생성한 앱을 대조합니다.
- 기본 Node 환경에서 생성한 웹 앱 네 가지를 Chromium으로 검사하고 초기 번들 크기를 작업 요약에 기록합니다.
- 루트 설명과 일반 문서만 변경한 PR은 앱 검사를 생략하고, 생성에 쓰이는 규칙과 템플릿이 변경되면 검사합니다.

`cli-recovery.yml`은 CLI·모바일 자산·루트 패키지·Node 버전·해당 워크플로가 바뀐 PR에서 Windows 파일 복구를 확인합니다. 로컬에서는 `npm run test:recovery -w @frontend-kit/cli`로 같은 검사를 실행하세요. 임시 폴더에서 세 템플릿의 복사를 중단한 뒤 재시도해 원본과 보관본의 바이트, 복사 도중 교체한 사용자 파일의 보존 여부를 확인합니다.

`pr-policy.yml`은 브랜치 이름과 PR 제목을 검사합니다. CodeQL은 GitHub default setup으로 유지합니다.

Dependabot은 npm과 GitHub Actions를 월간 확인하고 minor·patch 업데이트를 묶습니다. npm 보안 업데이트는 별도 그룹으로 묶으며 메이저 업데이트는 개별 검토합니다. [라이브러리 결정](.agents/rules/infra/library-decisions.md)에서 보류한 TypeScript·ESLint 메이저와 Node 런타임 메이저를 따르는 `@types/node` 메이저는 버전 업데이트에서 제외합니다. 버전 업데이트 PR 상한은 npm 3개, GitHub Actions 2개입니다.

## 검증

```bash
npm audit
npm run check:notices
npm run tsc
npm run lint
npm run prettier
npm test -- --coverage --runInBand
npm run doctor:mobile
npm run build
```

기본 빌드를 마친 뒤 Admin의 로그인과 서버 목록까지 브라우저로 검사하려면 아래 순서로 실행하세요. 테스트가 임시 서버를 직접 시작하고 종료합니다. CI에서 실행하는 Chromium 검사만 필요하면 브라우저 설치는 `npm exec -w @frontend-kit/admin -- playwright install --only-shell chromium`, 테스트는 `npm run test:admin:browser -- --project=chromium`으로 실행하세요.

```bash
npm run build:admin:api
npm exec -w @frontend-kit/admin -- playwright install chromium firefox webkit
npm run test:admin:browser
npm run test:notices
npm run test:surfaces
npm run test:mcp -w @frontend-kit/admin
```

`npm run test:surfaces`는 임시 모의 API를 띄워 빌드한 Playground에서 로그인과 로그아웃을 확인합니다. 첫 세션 확인 중에는 입력만 받고, 직접 제출하면 한 번의 로그인으로 원래 요청한 계정 화면에 돌아가는지 검사합니다. 게시판에서 로그아웃하면 주소와 분류가 유지되고 계정 화면에 들어갈 때 다시 로그인을 요구해야 합니다.

같은 명령으로 공지 초안의 승인과 보관, OpenUI·A2UI의 본문 표시, 입력 크기와 오류 복구도 확인합니다. Starter에서는 서비스 이름 검증과 초기화, 공지 필터와 수신 중단·재연결을 검사합니다.

`npm run test:notices`는 일회용 비밀번호로 임시 서버를 실행합니다. Chromium에서 관리자와 조회 전용 사용자, 비로그인 방문자의 화면을 확인하고 웹과 모바일 조회 코드로 초안·게시·수정·삭제 결과와 공지 홈의 표시 순서를 대조합니다. 열린 알림 화면에도 변경이 반영되는지 확인합니다. 기기별 화면과 제스처는 별도로 확인하세요.

독립 웹 앱의 화면 회귀와 초기 번들 크기는 아래 명령으로 확인하세요. 각 명령이 새 임시 폴더에서 앱을 생성하고 설치·감사·빌드한 뒤 브라우저를 열어 검사합니다. 실행을 마치면 해당 폴더를 정리합니다.

```sh
npm exec -w @frontend-kit/cli -- playwright install --only-shell chromium
npm run test:generated -- --starter
npm run test:generated
npm run test:generated -- --template next --profile tailwind/antd --profile scss/none
npm run test:generated -- --bundler webpack --surfaces --profile scss/none
npm run test:generated -- --all --notices
npm run --silent test:generated -- --all --json > generated-results.json
```

생성 앱을 검사할 때는 브라우저에서 다른 출처로 직접 보내는 HTTP 요청을 차단하고 실패로 처리합니다. [Playwright의 요청 라우팅](https://playwright.dev/docs/api/class-page#page-route)을 사용하므로 HTTP 캐시는 꺼집니다.

`--starter`는 선택 기능 없이 생성한 Next.js 앱에서 서비스 이름 입력 오류, 미리보기, 초기화 취소·확인과 키보드 초점을 검사합니다. 첫 화면이 같은 출처의 API, 인증·게시판 경로에 요청해도 실패합니다. `--browser`와 `--json`을 함께 쓸 수 있습니다.

`--bundler webpack` 또는 `--bundler turbopack`을 지정하면 Next.js 앱만 검사합니다. 위 Webpack 명령은 같은 선택 기능을 켠 Tailwind·기본 UI와 SCSS·자체 컨트롤 구성을 비교합니다. `--starter`에도 번들러를 지정할 수 있습니다.

옵션 없이 실행하면 Tailwind와 기본 UI로 만든 Next 및 Admin을 각각 Material UI와 CSS Modules 방식의 앱과 비교합니다. `--all`은 지원하는 웹 조합 20개를 확인합니다. `--notices`를 함께 지정하면 Next에 공지 화면을 포함해 `/a2ui`를 검사합니다. `--surfaces`는 선택 기능을 모두 넣어 독립 앱의 공지 홈, 편집·게시·복원, 초안 승인, OpenUI 비교, 알림 수신을 확인합니다. 공지 등록과 앱 간 조회는 `npm run test:notices`로 확인하세요. 다른 브라우저까지 설치했다면 `--browser chromium --browser firefox --browser webkit`을 함께 지정할 수 있습니다. 1280px·320px 밝은 화면과 390px 어두운 화면에서 검색, 입력 오류 복구, 본문 색상과 명도 대비, 강제 색상, 키보드 초점과 가로 넘침을 확인합니다.

크기는 1280px의 새 브라우저 화면에서 페이지 로드가 끝나고 입력란이 보일 때까지 요청한 같은 출처의 JS·CSS 파일을 기준으로 합니다. `--starter`는 `/`의 서비스 이름 입력란을, 다른 검사는 `/a2ui`의 검색창을 기다립니다. 같은 URL은 한 번만 세고, 원본과 파일별 gzip 압축 결과를 합산합니다.

다른 화면의 파일이 섞이지 않도록 측정 중에만 [Next.js 라우터의 미리 가져오기](https://nextjs.org/docs/app/guides/prefetching)를 보류하고 측정이 끝나면 재개합니다. 인라인 코드, 헤더로 구분할 수 있는 미리 가져오기와 후속 조작에서 불러오는 파일은 제외하므로 실제 전송량과 다를 수 있습니다.

Jest는 branches·functions·lines·statements 각각 **60%** 커버리지를 요구합니다. FSD 경계 규칙을 포함한 ESLint 검사는 CI를 차단합니다. 빌드한 앱은 `npm start`(Starter), `npm run start:admin`(Admin), `npm run start:playground`(Playground)로 실행합니다.

릴리스 전에는 Playground의 실제 브라우저에서 가입·로그인·보호 경로 복귀·계정 변경·로그아웃, 게시글 CRUD·검색·필터·페이지 이동을 확인합니다. 모바일·데스크톱, 라이트·다크, 키보드 포커스와 가로 넘침도 확인합니다. Jest의 Auth.js 모킹과 데모 API 통과가 실제 백엔드 및 배포 환경의 인증 검증을 대신하지 않습니다.

### 한글 입력 중 게시글 재조회

1. 테스트용 mock에서 같은 글의 두 번째 편집 조회(`GET /api/posts/:id/edit`)가 처음과 다른 제목과 본문을 반환하도록 준비합니다. Firefox와 Safari에서 글 수정 화면을 엽니다.
2. 한글 입력기를 켜고 본문 중간에서 한 음절을 조합합니다. 입력이 확정되거나 편집기가 포커스를 잃지 않도록, 다른 창을 클릭하지 않고 재연결을 일으킵니다. 자동화에서는 입력 전에 타이머를 예약해 편집 창에 `offline`, `online` 이벤트를 차례로 보낼 수 있습니다.
3. 건드리지 않은 제목이 새 값으로 바뀌면 재조회가 끝난 것입니다. 조합 중인 본문과 커서 위치가 그대로인지 확인합니다. 받침을 더해 음절을 완성한 뒤 저장하고, mock이 받은 `PUT /api/posts/:id`의 `contents`에 완성된 음절이 원래 위치에 한 번만 들어 있는지 확인합니다.
4. 서식 편집(WYSIWYG)과 Markdown 모드에서 각각 반복합니다.

### Docker 첫 실행

새 체크아웃에서 [Playground 개별 실행](#playground-개별-실행)에 따라 `apps/playground/.env`를 준비하고 `docker compose --env-file apps/playground/.env up --build`를 실행합니다. `docker compose --env-file apps/playground/.env ps`에서 `mock-api`가 `healthy`이고 `next-js`가 실행 중인지 확인합니다. 기본 포트에서는 `http://localhost:9090/api/posts`의 게시글 제목이 `http://localhost:3000/post` 목록에도 표시돼야 합니다.

프로젝트 규칙의 원본은 [`.agents/rules/`](.agents/rules)이며 에이전트 진입점은 [`AGENTS.md`](AGENTS.md)입니다. `CLAUDE.md`·`GEMINI.md`는 이 파일을 가리킵니다.
