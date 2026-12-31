---
paths:
  - '**/*.spec.tsx'
  - 'packages/*/**/*.spec.mjs'
  - 'apps/*/jest.config.*'
  - 'apps/*/jest.setup.ts'
  - 'apps/*/src/shared/api/mocks/**'
---

# Testing Guide

경로 `src/…`와 앱 설정 파일은 현재 작업하는 앱의 루트에서 해석한다.

> 대상: **Jest 30 + Testing Library + MSW 3**
> 상위 문서: [`.agents/rules/code-style/code-conventions.md`](../code-style/code-conventions.md)

<!-- kit-only:start -->

## Mobile과 공통 패키지 테스트

- [Mobile](../architecture/mobile.md)은 Expo Router가 테스트를 경로로 수집하지 않도록 `tests/*.spec.tsx`를 사용한다. `jest-expo`와 React Native Testing Library로 실제 라우팅을 검사하고 `@frontend-kit/ui-native`까지 커버리지에 포함한다.
- `core`와 `tokens`의 순수 로직은 `test/index.spec.ts`에서 Jest 30과 ts-jest로 검사한다. 이름 검증과 양쪽 팔레트의 일치를 확인한다.
- 웹 Jest에서 `react`와 `react-dom`의 하위 모듈까지 앱의 설치 경로로 해석한다. 테스트 라이브러리와 공통 UI가 같은 React 인스턴스를 써야 한다.

## Admin 테스트

`jest.config.mjs`에서 Jest 30과 ts-jest로 ESM을 실행한다. `jest.setup.ts`는 대화상자 동작을 보완하고 테스트마다 토스트와 브라우저 저장소를 비운다. 기본 모드는 브라우저 저장소를 사용한다. 서버 모드의 HTTP 동작은 `src/app/api/index.spec.tsx`에서 임시 루프백 서버를 띄워 검사한다. `createMemoryRouter`로 직접 진입, 조회 조건, 뒤로 가기, 저장 실패와 초점 복귀를 검증한다. 생성 앱과 모노레포 모두 공통 UI 소스를 커버리지에 포함한다.

`apps/admin/e2e/admin.e2e.ts`는 기본 및 API 빌드를 Playwright로 확인한다. 서버마다 임시 비밀번호와 포트를 사용하고 검사가 끝나면 종료한다. [브라우저 설치와 실행 절차](../../../README.md#검증)를 따른다.

아래 `next/jest`와 MSW 설정은 Next.js 앱에 적용한다. 공통 테스트 파일명과 네 지표 60% 기준은 모든 앱에 적용한다.

<!-- kit-only:end -->

## 1. 환경 구성

- 러너: Jest 30 — `jest.config.ts`
- DOM: `jest-fixed-jsdom` (MSW 호환 fork)
- Setup: `jest.setup.ts` — MSW `testServer` 부트와 핸들러 초기화, `console.error` 억제, 알림·`sessionStorage` 비우기, `<dialog>` 보완

<!-- kit-only:start -->

- Playground는 날짜만 받은 값이 하루 앞당겨지는 오류를 확인하기 위해 `jest.config.ts`에서 시간대를 `America/Los_Angeles`로 고정한다.
- `next-auth/react` 모킹: `jest.config.ts`의 `moduleNameMapper`가 `src/shared/lib/testing/nextAuthReact.tsx`로 연결한다

<!-- kit-only:end -->

- 알림·대화상자: 앱이 네이티브 `alert`·`confirm`·`prompt`를 쓰지 않으므로 mock하지 않고, 화면에 렌더된 결과를 단언한다.
  - 알림을 확인하는 테스트는 `render(<Toaster />)`로 알림 영역(`@frontend-kit/ui`의 `Toaster`)을 함께 렌더하고 `findByText`로 문구를 찾는다. 떠 있는 알림은 `@shared/lib/testing/toast`의 `queryToasts()`로 센다. 알림은 한 박자 늦게 렌더되므로, 알림이 뜨지 않아야 하는 흐름은 화면 조회 대신 같은 모듈의 `spyOnToast()`로 알림 요청이 없었는지 확인한다. 화면과 `renderHook`의 wrapper에 넣으면 알림이 중복 렌더되므로 `Toaster`는 별도로 한 번만 렌더한다.
  - 변경 요청(mutation)의 실패 알림은 `getQueryClient()`가 만든 클라이언트에서만 표시된다. 직접 만든 `QueryClient`로 감싼 테스트에서는 나타나지 않는다.
  - 알림 상태는 전역이다. `jest.setup.ts`의 `afterEach`가 `toast.dismiss()`와 `sessionStorage.clear()`로 테스트마다 비운다.
  - 대화상자는 `getByRole('dialog' | 'alertdialog', { name })`로 찾고 안쪽 요소는 `within(dialog)`로 고른다. 닫힌 대화상자의 내용은 역할 조회에 잡히지 않는다.
  - jsdom은 `<dialog>`의 `showModal()`·`close()`를 구현하지 않아 `jest.setup.ts`가 열림 상태, 닫힐 때의 초점, `close` 이벤트를 보완한다. 닫히면 열기 전에 초점이 있던 요소로 되돌리고, 그 요소를 쓸 수 없으면 초점을 내려놓는다. `fireEvent.click`은 초점을 옮기지 않으므로 여는 버튼으로 돌아오는지 확인하려면 먼저 `focus()`한다. 브라우저가 Esc로 직접 닫는 경우는 테스트에서 `dialog.close()`를 호출해 재현한다. `close` 이벤트는 브라우저처럼 나중에 전달되므로 결과는 `waitFor`로 기다린다. 초점 가두기와 배경 비활성화는 실제 브라우저에서 확인한다.
- 변환: `next/jest`의 SWC만 사용. 별도 ts-jest preset은 두지 않는다.
- TypeScript 설정 로더: `ts-node` (`jest.config.ts` 로딩용)

---

## 2. ESM 패키지 transformIgnore 예외

`jest.config.ts`의 `extraTransformPkgs`:

```ts
const extraTransformPkgs = [
  'rettime',
  'until-async',
  'msw',
  '@msw',
  '@mswjs',
  '@open-draft',
  'cookie',
];
```

`msw` 3은 ESM 전용이고 의존성 `@msw/url`, `@mswjs/interceptors`, `@open-draft/until`, `rettime`, `until-async`, `cookie` 2도 ESM 전용이다. Jest는 CommonJS로 실행하므로 모두 예외 목록에 두어 변환하며, 하나라도 빠지면 전체 suite가 `Must use import to load ES Module`로 실패한다. 변환 예외는 경로의 `node_modules/` 구간마다 판정한다. `cookie` 2가 중첩 설치되더라도 바깥 패키지 `msw`와 안쪽 패키지 `cookie`가 모두 목록에 있어야 한다. `transpilePackages`가 추가되어도 기존 Next 변환 목록과 ESM 예외를 유지한다.
<!-- kit-only:start -->

Playground는 NextAuth/Auth.js의 `next-auth`, `@auth`와 데모 본문 검색에 쓰는 `parse5` 8 및 의존성 `entities`도 ESM 변환 예외에 포함한다. `cookie` 2는 Express의 0.7과 함께 설치되어 `msw/node_modules` 아래에 중첩될 수 있다.
<!-- kit-only:end -->

**테스트가 갑자기 깨지면 여기를 먼저 확인**. 예외 추가 시 `npm test` 전체 재실행 필수.

---

## 3. 커버리지 기준

- 기준: **60%** (branches / functions / lines / statements)
- `collectCoverageFrom`은 앱의 `src/**/*.{js,jsx,ts,tsx}` 및 실제로 해석된 공통 UI 패키지의 소스를 포함한다. V8 커버리지의 `rootDir`은 앱과 UI 소스를 모두 포함해야 한다.
- 신규 슬라이스 기여가 이 기준을 낮추면 CI 실패

---

## 4. 테스트 위치 정책

| 대상                           | 위치                                 | 네이밍            |
| ------------------------------ | ------------------------------------ | ----------------- |
| 페이지 통합 테스트 (현행)      | `src/app/**/*.spec.tsx`              | `signin.spec.tsx` |
| 훅 / 서비스 단위 테스트 (권장) | 슬라이스 내부 (`model/` 또는 `api/`) | `<file>.spec.tsx` |
| 컴포넌트 테스트                | 컴포넌트 옆 (`ui/`)                  | `<file>.spec.tsx` |

화면에 그려지는 결과는 페이지 통합 테스트로 확인한다. 컴포넌트 테스트는 화면 흐름으로 만들기 어려운 상태를 가진 공용 컴포넌트(대화상자, 알림 영역)에만 둔다. UI 컴포넌트 단위 snapshot 테스트는 지양 — 렌더 구조 변경에 취약하고 가치 낮음.

<!-- kit-only:start -->

폼 스키마의 오류 문구는 `@shared/lib/testing/form`의 `resolveFormErrors(schema, values)`로 단언한다. 화면과 같은 `zodResolver`가 고른 필드별 오류를 돌려주며, 이 값은 `safeParse`의 `issues[0]`과 다를 수 있다. 필드 하나의 규칙은 `z.object({ value: schema })`로 감싸 확인한다.
<!-- kit-only:end -->

앱의 테스트 파일 확장자는 `.spec.tsx`로 고정한다. `.test.tsx`는 사용하지 않는다.

<!-- kit-only:start -->

순수 JavaScript ESLint 설정 및 CLI 패키지는 Jest Node ESM 환경에서 `*.spec.mjs`로 테스트하며 동일한 네 지표의 60% 커버리지 기준을 적용한다. 특정 앱·패키지 테스트는 `npm test -w <패키지명> -- --runTestsByPath <경로>`로 실행한다.
<!-- kit-only:end -->

---

## 5. MSW 패턴

### 5.1 기본 핸들러

필요한 요청만 `server.use()`로 등록한다. 공용 도메인 핸들러는 `src/shared/api/mocks/handlers/*.ts`에 분리해 `handlers/index.ts`에서 합칠 수 있다. `http`와 `HttpResponse`는 `msw/http`에서 가져온다:

```ts
// src/shared/api/mocks/handlers/itemHandler.ts
import { http, HttpResponse } from 'msw/http';

export const itemHandler = [
  http.post('http://localhost:9090/api/items', () =>
    HttpResponse.json({ data: [] })
  ),
];
```

### 5.2 테스트 내부 오버라이드

```ts
server.use(
  http.post(
    'http://localhost:9090/api/items',
    () => new HttpResponse(null, { status: 401 })
  )
);
```

`server.resetHandlers()`는 `jest.setup.ts`의 `afterEach`가 자동 수행.

<!-- kit-only:start -->

### 5.3 Playground 개발 서버용 MSW

개발용 Express 앱은 `src/shared/api/mocks/app.ts`에서 구성한다. `npm run mock`은 `server.ts`에서 지정 포트로 실행하고, `npm run demo`는 `apps/playground/scripts/demo.mjs`에서 로컬 임시 포트를 배정한다. CORS와 요청 본문 크기 제한은 Express 미들웨어가 처리하고, 핸들러가 없는 요청은 404로 응답한다. 브라우저 Service Worker는 사용하지 않는다.

- 세 환경 모두 `createUserHandlers()`로 계정 핸들러를 구성한다. Jest의 기본 `handlers`는 고정 응답을 사용한다.
- `npm run mock`의 `mockHandlers`는 `data/demoPosts.json`의 예제를 바탕으로 목록 필터와 페이지, 상세·편집 조회를 처리한다. 변경 요청에는 고정 응답을 반환한다. 테스트에서 이 동작이 필요하면 `server.use(...mockHandlers)`로 해당 테스트에만 적용한다.
- `npm run demo`는 `createDemoApp()`으로 실행마다 독립적인 메모리 저장소와 API 토큰을 만든다. 본문 검색은 `parse5`로 HTML을 파싱해 텍스트만 비교한다. 글 변경과 공개 범위에 따른 조회를 검증하는 테스트는 매번 새 `createDemoHandlers()`를 사용한다.

---

<!-- kit-only:end -->

## 6. TanStack Query 테스트 팁

- `QueryClientProvider`로 감싸기 필수
- 조회만 검증하는 테스트는 `new QueryClient()`를 만들어 캐시를 격리한다
- 변경 요청의 실패 알림까지 검증하는 테스트는 앱의 `getQueryClient()`를 쓴다 (§1)
- `retry: false` 옵션으로 실패 테스트의 지연 방지
- MSW 3에서는 `server.listen({ onUnhandledFrame: 'error' })`로 처리하지 않은 요청을 막을 수 있다.

```ts
const createTestQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });
```

참고: `src/shared/api/tanstack-query/client.ts` — 앱의 `QueryClient`와 변경 요청 실패 알림 설정.

---

## 7. 기본 체크리스트 (새 테스트 작성 전)

1. 파일명 `*.spec.tsx` 인가
2. `QueryClientProvider`로 감쌌는가 (TanStack Query 사용 시)
3. MSW 핸들러가 요청 경로와 일치하는가 (오타 방지)
4. `waitFor(...)` 또는 `findBy*` 로 비동기 상태 대기했는가
5. `router.push` 등 side effect는 mock 했는가 (`jest.spyOn`·`jest.fn`). 알림을 단언한다면 `<Toaster />`를 렌더했는가 (§1)

---

## 8. Vitest 전환?

현재 **유지 결정** — 근거와 재검토 조건은 `.agents/rules/infra/library-decisions.md` §Jest → Vitest 참조.

---

## 9. 참고 자료

- Jest: https://jestjs.io
- Testing Library: https://testing-library.com
- MSW: https://mswjs.io
