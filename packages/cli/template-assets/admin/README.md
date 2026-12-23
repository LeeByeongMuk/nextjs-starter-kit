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

변경 사항은 현재 브라우저의 `localStorage`에 출처와 `package.json`의 이름별로 저장합니다. 다른 브라우저나 포트에서는 공유되지 않습니다. 예제 초기화는 이 앱에서 저장한 회원과 게시글 변경 사항을 지웁니다. 이 예제의 역할과 상태 변경은 실제 접근 권한을 제어하지 않습니다.

## 기능 재사용

| 적용할 기능                        | 시작할 위치                                                                                                                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 검색·필터·정렬·페이지 이동·더 보기 | `src/shared/ui/data-list`의 `DataList`에 항목, 검색할 문자열을 만드는 함수, 필터와 열을 전달하세요. 실제 사용 예는 `src/views/members`와 `src/views/posts`에서 볼 수 있습니다. |
| 마크다운 편집·미리보기             | `src/shared/ui/markdown-editor`의 `MarkdownEditor`와 `MarkdownPreview`를 사용하세요. 폼과 연결하는 예는 `src/features/post-edit`에 있습니다.                                   |
| 가상 데이터 교체                   | `src/entities/member`와 `src/entities/post`에서 검증과 저장을 처리합니다. `src/shared/lib/collection.ts`는 로컬 저장소를 담당합니다.                                           |

더 보기는 로컬 목록의 행을 8개씩 추가로 표시합니다. API를 연결할 때는 서버에서 조건과 페이지를 처리하고 사용자 인증과 권한을 검증하세요.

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

`build/`의 정적 파일을 배포합니다. 직접 링크와 새로고침이 작동하도록 정적 호스트에서 실제 파일 요청은 그대로 제공하고 나머지 앱 경로는 `index.html`로 연결하세요. 배포 전에 회원 목록과 게시글 편집 주소를 직접 열어 확인하세요.
