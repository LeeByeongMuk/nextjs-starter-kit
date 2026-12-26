---
paths:
  - 'apps/*/src/**/*'
  - 'apps/*/eslint.config.mjs'
  - 'apps/*/tsconfig.json'
---

# Feature-Sliced Design (FSD) Guide

경로 `src/…`와 앱 설정 파일은 현재 작업하는 앱의 루트에서 해석한다.

## 프리플라이트 (새 파일 배치 결정 — 순서대로 걷다가 첫 매치에서 멈춘다)

1. 도메인 무관 프리미티브 (button, spinner, date util, env config) → `src/shared/<segment>/...`
2. 도메인 모델·도메인 공용 UI (Post 타입, AuthHeader, Pagination) → `src/entities/<entity>/<segment>/...`
3. 사용자 행동 플로우 (sign-in form, post-create mutation, list filter) → `src/features/<domain>-<action>/<segment>/...`
4. 여러 features/entities를 한 UI 블록으로 조합 → `src/widgets/<widget-name>/<segment>/...`
5. 한 라우트의 전체 화면 조합 → `src/views/<route-name>/`
6. Next.js 라우팅/라이프사이클 산물 (`src/app/**`의 `page/layout/loading/error/route`, `src/proxy.ts`) → 얇게 유지, 화면 합성은 `views`/`widgets`, 루트 공급자와 UI는 하위 공개 API 사용

**워크플로 규칙.**

- 새 슬라이스 = 같은 편집에서 `index.ts` 생성 (빈 파일도 의도적이면 OK)
- §5의 `@<layer>/*` alias만 사용. 슬라이스를 가로지르는 상대 import 금지 (슬라이스 내부 상대 import는 OK)
- 역방향 import · 같은 레이어 형제 슬라이스 import · deep import는 ESLint가 잡는다 — 룰과 싸우지 말고 배치를 고친다 (§1, §4)

<!-- kit-only:start -->

- NextAuth 설정은 `src/app/auth/config.ts` (§6)
- Admin의 `src/app/main.tsx`는 React 루트를 만들고 `src/app/routes.tsx`는 React Router의 라우트와 공통 레이아웃을 연결한다. 회원·게시글 화면은 `views` 공개 API에서 지연 로드한다. 위 6번과 §7의 라우팅 기준은 Admin의 진입점과 라우트에도 적용한다. 도메인에 의존하지 않는 표와 편집기는 `shared/ui/`에 둔다. Admin의 선택형 HTTP 경계는 `src/app/api/`에 두고 Vite 개발 서버와 미리보기에서만 연결한다. 브라우저 코드는 서버 모듈을 가져오지 않는다. 스키마와 가상 데이터는 각 도메인의 공개 API를 사용한다.

<!-- kit-only:end -->

의심스러우면 파일을 만들기 전에 사용자에게 묻는다. 상세 근거와 엣지 케이스는 §7.

---

> 참고: Next.js 16 App Router와의 호환을 위해 FSD 표준의 `pages` 레이어는 **`views`** 로 네이밍한다 (라우팅 계층인 `src/app`과 명확히 구분).

## 개요

Feature-Sliced Design은 프런트엔드 코드를 **계층(layer) → 슬라이스(slice) → 세그먼트(segment)** 의 3단계로 조직하는 아키텍처 방법론이다. 본 문서는 이 프로젝트에 적용되는 규칙·네이밍·import 방향을 정의한다.

해결하려는 문제:

- 기능 단위 응집도를 강제해 도메인 코드가 흩어지는 현상 차단
- import 방향을 한쪽으로 고정해 순환 참조·의도치 않은 결합 제거
- 신규 인원과 Claude가 동일한 의사결정 트리로 새 코드를 배치

---

## 1. 레이어 정의

상위 레이어는 하위 레이어만 import 할 수 있다. 동일 레이어의 다른 슬라이스끼리도 직접 import 금지(공유물은 한 단계 아래로 끌어내림).

| 레이어     | 디렉터리                   | 책임                                                                                   | 비고                                                                                           |
| ---------- | -------------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `app`      | `src/app/`, `src/proxy.ts` | Next.js 라우팅·생명주기 아티팩트(`page`/`layout`/`loading`/`error`/`route`/`proxy` 등) | **얇게** 유지. 실제 합성은 `views`/`widgets`로 위임. 위치는 Next.js가 강제하므로 옮기지 않는다 |
| `views`    | `src/views/`               | 화면 단위 합성 (FSD 표준의 `pages`)                                                    | App Router `page.tsx`가 import                                                                 |
| `widgets`  | `src/widgets/`             | 여러 features/entities를 묶는 독립 UI 블록                                             | 단일 features만 사용한다면 widget 불필요                                                       |
| `features` | `src/features/`            | 사용자 인터랙션 단위 (signin form, post-create flow)                                   | 슬라이스명: `<도메인>-<액션>` (e.g. `auth-signin`)                                             |
| `entities` | `src/entities/`            | 도메인 모델 + 도메인 공용 UI/타입                                                      | User, Post 등 비즈니스 엔티티                                                                  |
| `shared`   | `src/shared/`              | 도메인 무관 재사용 자산                                                                | UI 프리미티브, 유틸, 설정                                                                      |

### Import 방향 (요약)

```
app  →  views  →  widgets  →  features  →  entities  →  shared
```

화살표 반대 방향 import는 ESLint(`boundaries/dependencies` policies)가 차단한다.

---

## 2. 슬라이스 명명 규칙

- **kebab-case**: `post-list`, `auth-signin`, `auth-account`
- features는 `<도메인>-<액션>` 형태 권장 (검색·grouping 용이)
- entities는 단일 명사 (`auth`, `post`, `user`)
- views는 라우트와 직관적으로 매핑되는 이름 (`post-detail`, `signin`, `home`)

---

## 3. 세그먼트 표준

각 슬라이스 내부는 다음 세그먼트로 분리한다.

| 세그먼트  | 내용                             | 예시                                                   |
| --------- | -------------------------------- | ------------------------------------------------------ |
| `ui/`     | 컴포넌트 (React)                 | `SignInForm.tsx`, `PostListItem.tsx`                   |
| `model/`  | 상태/훅/뷰모델/폼 스키마·타입    | `useSignInForm.ts`, `usePostListManager.ts`, `form.ts` |
| `api/`    | 서버 통신, 요청/응답 스키마·타입 | `signinService.ts`, `types.ts`(Req/Res)                |
| `lib/`    | 슬라이스 로컬 헬퍼 (외부 비공개) | 날짜 포맷터, validators                                |
| `config/` | 상수, 설정값                     | `TOKEN_KEY`, `POST_TYPE_LABELS`                        |

세그먼트는 모두 선택. 사용 안 하면 폴더를 만들지 않는다.

---

## 4. 공개 API 규칙 (Public API)

각 슬라이스 루트에 `index.ts`를 둬 외부에 노출할 심볼만 re-export 한다.

```ts
// src/features/auth-signin/index.ts
export type { SignInReq, SignInRes } from './api/types';
export { useSignInForm } from './model/useSignInForm';
export { default as SignInForm } from './ui/SignInForm';
```

외부에서는 슬라이스 루트 import만 허용:

```ts
//  허용
import { SignInForm } from '@features/auth-signin';

//  금지 — 내부 경로 직접 접근
import { SignInForm } from '@features/auth-signin/ui/SignInForm';
```

ESLint `boundaries/dependencies`(Public API policy) + `fsd/relative-imports`가 강제한다.

---

## 5. Path Alias 규칙

`tsconfig.json`에 정의된 alias만 사용한다. 상대경로(`../../../`)는 슬라이스 내부로만 허용하며 alias에 `.` 또는 `..` 경로 세그먼트를 사용하지 않는다.

| Alias         | 매핑             |
| ------------- | ---------------- |
| `@app/*`      | `src/app/*`      |
| `@views/*`    | `src/views/*`    |
| `@widgets/*`  | `src/widgets/*`  |
| `@features/*` | `src/features/*` |
| `@entities/*` | `src/entities/*` |
| `@shared/*`   | `src/shared/*`   |
| `@styles/*`   | `src/styles/*`   |
| `@public/*`   | `public/*`       |

---

## 6. Next.js 통합 규칙

- **`src/app/**/page.tsx`는 `views/`만 import**. 비즈니스 로직·합성은 view에 위임.
  ```tsx
  // src/app/(domain)/post/(list)/page.tsx
  export { PostListView as default } from '@views/post-list';
  ```
- 메타데이터(`export const metadata`, `generateMetadata`)는 `page.tsx` 또는 `layout.tsx`에 둔다(Next.js가 이 두 파일에서만 인식).
- `layout.tsx`도 얇게 유지한다. 공급자와 공통 UI는 하위 레이어·패키지 공개 API로 연결하고, 합성 로직이 자라면 view 또는 widget으로 추출한다. `loading`·`error`·`not-found`도 공통 UI를 사용해 상태만 표시한다.
- 클라이언트/서버 컴포넌트 분기(`'use client'`)는 view 또는 widget에서 결정.
- 서버 액션이 스키마나 함수를 가져오는 슬라이스(`@entities/auth`, `@entities/post`)의 barrel은 서버 모듈 그래프에도 포함된다. 이 barrel이 내보내는 컴포넌트 가운데 hook을 쓰는 것은 파일에 `'use client'`를 직접 선언한다 — 빠지면 production build가 실패한다.
- `src/proxy.ts`는 Next.js 16에서 필요에 따라 사용하는 Node.js 런타임 요청 경계다. Next.js가 위치를 `src/` 루트로 강제하므로 옮기지 않는다(`src/app/` 안에 두지 못함). app 레이어 멤버이며, 다른 routing 파일과 동일하게 얇게 유지한다.
- `src/app/api/**/route.ts`는 라우트 핸들러로서 app 레이어 멤버. 비즈니스 로직은 features/entities/shared로 위임한다.
- Route Group(`(domain)`, `(auth)` 등) 네이밍은 라우팅 표현이며 FSD 슬라이스와 1:1 매핑하지 않는다.

<!-- kit-only:start -->

### NextAuth 설정 위치

NextAuth v5는 `auth.ts`의 위치를 강제하지 않는다. 본 프로젝트는 NextAuth 설정을 **app 레이어 (`src/app/auth/config.ts`)에 둔다**. 이유: 이 파일은 인증 플로우(`fetchSignIn`, `fetchUser`)를 오케스트레이션하므로 features/entities를 호출할 권한이 필요하고, 이는 app 레이어에서만 허용되기 때문. proxy와 route handler는 `@app/auth/config`로 import.

---

<!-- kit-only:end -->

## 7. 결정 가이드 — "이 코드는 어디에 둬야 하나"

위에서부터 순서대로 답하고, 처음 매칭되는 곳에서 멈춘다.

1. **도메인과 무관한가?** (버튼, 스피너, 날짜 유틸, 환경 설정 등) → `shared/<segment>/`
2. **특정 도메인의 모델/공용 UI인가?** (Post 타입, AuthHeader, Pagination) → `entities/<entity>/<segment>/`
3. **사용자 인터랙션/플로우인가?** (폼 제출, 리스트 필터링, 뮤테이션) → `features/<도메인>-<액션>/<segment>/`
4. **여러 features/entities를 묶는 독립 UI 블록인가?** → `widgets/<widget-name>/<segment>/`
5. **하나의 라우트 화면 전체 합성인가?** → `views/<route-name>/`
6. **Next.js 라우팅·생명주기 아티팩트인가?** (`page`/`layout`/`loading`/`error`/`route` under `src/app/**`, `src/proxy.ts`) → `app` 레이어. 위치는 Next.js가 강제하므로 옮기지 않고, 합성은 `views`/`widgets`에서 import만 한다

같은 코드가 여러 features에서 쓰이면 하단 레이어로 끌어내려 공유한다(entities 또는 shared).

---

## 8. ESLint 강제 규칙

`eslint-plugin-boundaries`로 다음을 차단한다. `@frontend-kit/eslint-config/fsd`는 소비 앱 루트와 `tsconfig.json`을 기준으로 경계를 계산한다:

- 레이어 방향 위반 (`shared`가 `features` import 등) — `boundaries/dependencies` (레이어 방향 policy)
- 동일 레이어 슬라이스 간 직접 import (`features/post-list`가 `features/post-detail` import) — `boundaries/dependencies` (같은 레이어 disallow policy)
- 슬라이스 내부 경로 deep import (`@features/auth-signin/ui/SignInForm`) — `boundaries/dependencies` (Public API policy)
- 슬라이스나 레이어를 가로지르는 상대 경로 및 같은 슬라이스 내 alias — `fsd/relative-imports`
- 어느 레이어에도 속하지 않는 디렉터리 추가 — `boundaries/no-unknown-files`

모든 FSD boundaries 위반은 `error`로 처리하며 CI를 차단한다. 패키지는 `package.json`의 `exports`에 선언한 공개 경로만 사용하고 경계 밖의 상대 경로로 접근하지 않는다.

<!-- kit-only:start -->

## 워크스페이스 경계

Mobile의 `src/app`은 Expo Router가 사용한다. `_layout.tsx`에 공급자와 내비게이션을 연결하고 각 라우트는 화면을 `views`에 위임한다. FSD 방향과 슬라이스의 공개 API는 웹과 같다. 경로 테스트는 라우트 폴더 밖에 둔다. 자세한 기준은 [모바일 규칙](mobile.md)을 따른다.

`apps/starter`, `apps/playground`, `apps/admin`, `apps/mobile`은 각각 독립 FSD 루트를 갖는다. 앱 간 직접 import 및 패키지의 앱 참조를 금지한다. 웹·네이티브 UI, 색상, 검증, ESLint, TypeScript 공통 패키지는 `packages/`에 위치하고 `@frontend-kit/*` 이름의 공개 API를 사용한다. `workspace/imports` 규칙이 소스와 설정 파일의 경계를 모두 강제한다. 웹 프리셋은 네이티브 UI 참조를, 네이티브 프리셋은 웹 UI·웹 토큰 CSS·React DOM 참조를 차단한다.
<!-- kit-only:end -->

---

## 9. 참고 자료

- 공식 문서: https://feature-sliced.design
- Next.js 통합 가이드: https://feature-sliced.design/docs/guides/tech/with-nextjs
- `eslint-plugin-boundaries`: https://github.com/javierbrea/eslint-plugin-boundaries
- Next.js Proxy: https://nextjs.org/docs/app/api-reference/file-conventions/proxy
