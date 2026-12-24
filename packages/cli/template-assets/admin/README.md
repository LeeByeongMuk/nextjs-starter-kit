# 회원과 게시글 관리

React 19, React Router, Vite로 만든 한국어 관리자 화면입니다. 인증이나 API 서버 없이 실행할 수 있습니다. **회원과 게시글은 가상 데이터입니다.** 실제 계정 정보나 민감한 내용을 입력하지 마세요.

## 실행

Node.js와 npm 버전은 `.nvmrc`와 `package.json`을 따릅니다.

```sh
nvm install
nvm use
npm ci
npm run dev
```

터미널에 표시된 로컬 주소를 여세요. 첫 화면은 회원 목록입니다.

- `/members`에서 이름이나 이메일을 검색하고 상태·역할을 조합해 보세요. 가상 회원을 등록하거나 기존 회원을 선택해 상태와 역할을 바꿀 수 있습니다.
- `/posts`에서 제목·본문·작성자로 검색하고 분류와 상태를 선택하세요. 제목을 누르면 상세 내용이 열립니다. 두 목록에서 페이지 이동과 더 보기를 전환할 수 있습니다. 더 보기 모드에서는 목록 끝이 보이면 다음 결과를 불러옵니다.
- `/posts/new`에서 Markdown으로 글을 작성하세요. 기존 게시글은 상세 화면에서 삭제하거나 `/posts/:postId/edit`에서 수정할 수 있습니다. `:postId`에는 게시글의 식별자가 들어갑니다.

목록 조건은 URL에 반영됩니다. 예를 들어 `/members?status=active&sort=name`은 활성 회원을 이름순으로 정렬하고, `/posts?mode=more&page=2`는 첫 두 페이지를 함께 표시합니다.

기본 모드에서는 변경 사항을 현재 브라우저의 `localStorage`에 출처와 `package.json`의 이름별로 저장합니다. 다른 브라우저나 포트에서는 공유되지 않습니다. 예제 초기화는 이 앱에서 저장한 회원과 게시글 변경 사항을 지웁니다. 이 예제의 역할과 상태 변경은 실제 접근 권한을 제어하지 않습니다.

## 선택 사항 — 로그인과 API

개발 중 두 브라우저에서 같은 가상 데이터를 보거나 서버 페이지네이션을 확인할 때 사용합니다. Bash 또는 Zsh에서 다음 블록을 실행하고 12~128자의 테스트 전용 비밀번호를 입력하세요. 입력한 값은 화면에 표시되지 않습니다.

```bash
(
  printf '테스트 전용 비밀번호를 입력하세요\n'
  read -rs ADMIN_PASSWORD
  ADMIN_PASSWORD="$ADMIN_PASSWORD" npm run dev:api
)
```

터미널에 보이는 `127.0.0.1` 주소에 접속하고 같은 비밀번호로 로그인합니다. 두 번째 브라우저에서 회원을 등록한 뒤 첫 번째 브라우저를 새로고침해 보세요. 동일한 회원을 두 곳에서 동시에 수정하면 먼저 저장한 내용이 유지됩니다.

- 비밀번호는 서버 프로세스에서만 읽습니다. `VITE_` 접두사가 붙은 환경 변수나 코드, 브라우저 저장소에 넣지 마세요. 설정이 없으면 서버 모드가 시작되지 않습니다.
- 세션은 로그인 후 30분간 유지됩니다. 로그아웃하면 같은 세션을 쓰는 다른 탭의 관리 화면도 닫힙니다. 1분 동안 비밀번호를 5회 잘못 입력하면 잠시 로그인이 제한됩니다.
- 세션 만료나 다른 탭의 로그아웃으로 중단된 게시글은 같은 탭에서 같은 서버에 다시 로그인하면 복원됩니다. 그사이 원글이 삭제됐다면 남은 초안을 읽고 복사할 수 있습니다. 초안은 탭 메모리에만 남습니다. 직접 로그아웃하거나 새로고침하거나 서버를 다시 시작하면 복원할 수 없습니다. 등록 응답이 끊겼다면 같은 작성 화면에서 내용 변경 없이 다시 저장하세요.
- 회원과 게시글은 실행 중인 서버에만 보관합니다. 서버를 다시 시작하면 세션과 변경 사항이 사라집니다. 브라우저 모드의 데이터는 보존됩니다.
- 이 예제는 신뢰하는 로컬 환경에서 운영자 한 명으로 테스트할 때 사용합니다. 쿠키는 같은 호스트의 다른 포트로도 전송될 수 있습니다. 실서비스에서는 HTTPS, 별도 인증·권한 검사와 영구 저장소를 갖춘 서비스에 연결하세요.

빌드된 화면을 서버와 함께 확인하려면 `npm run build:api` 후 위 블록의 명령을 `npm run start:api`로 바꾸세요. `out/api/`에는 브라우저 파일이 있습니다. 로그인과 데이터 요청에는 같은 출처의 API가 필요합니다.

## 기능 재사용

| 적용할 기능                        | 시작할 위치                                                                                                                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 검색·필터·정렬·페이지 이동·더 보기 | `src/shared/ui/data-list`의 `DataList`에 항목, 검색할 문자열을 만드는 함수, 필터와 열을 전달하세요. 실제 사용 예는 `src/views/members`와 `src/views/posts`에서 볼 수 있습니다. |
| 마크다운 편집·미리보기             | `src/shared/ui/markdown-editor`의 `MarkdownEditor`와 `MarkdownPreview`를 사용하세요. 폼과 연결하는 예는 `src/features/post-edit`에 있습니다.                                   |
| 가상 데이터 교체                   | `src/entities/member`와 `src/entities/post`에서 검증과 저장을 처리합니다. `src/shared/lib/collection.ts`는 로컬 저장소를 담당합니다.                                           |

기본 모드에서는 로컬 목록을 8행씩 표시합니다. 서버 모드에서는 `DataList`에 `loadPage`를 전달해 한 번에 최대 8건을 요청합니다. `src/features/session-access`에서 로그인과 로그아웃을, `src/app/api`에서 서버를, `src/entities/*/api`에서 요청과 응답 처리를 확인할 수 있습니다. [서버 연동 계약](.agents/rules/architecture/data-fetching.md)을 참고하세요.

## 개발과 배포

라우트는 `src/app/`, 화면은 `src/views/`에서 관리합니다. `vendor/`의 UI, TypeScript 및 ESLint 설정은 이 프로젝트의 소스입니다. UI는 `@frontend-kit/ui`와 `@frontend-kit/ui/styles.css`로 사용합니다. 개발 규칙은 [AGENTS.md](AGENTS.md)를 참조하세요.

```sh
npm audit
npm run tsc
npm run lint
npm run prettier
npm test -- --coverage --runInBand
npm run build
npm start
```

기본 모드에서는 `build/`의 정적 파일을 배포합니다. 직접 링크와 새로고침이 작동하도록 정적 호스트에서 실제 파일 요청은 그대로 제공하고 나머지 앱 경로는 `index.html`로 연결하세요. 배포 전에 회원 목록과 게시글 편집 주소를 직접 열어 확인하세요.

### 브라우저 테스트

두 모드를 빌드한 다음 Playwright로 검사할 수 있습니다. 브라우저 설치는 처음 실행하거나 버전을 변경했을 때만 필요합니다. 테스트가 임시 서버와 테스트 전용 비밀번호를 준비합니다.

```bash
npm run build
npm run build:api
npm exec -- playwright install chromium firefox webkit
npm run test:browser
```

Chromium만 검사하려면 마지막 두 명령 대신 `npm exec -- playwright install --only-shell chromium`과 `npm run test:browser -- --project=chromium`을 실행하세요.
