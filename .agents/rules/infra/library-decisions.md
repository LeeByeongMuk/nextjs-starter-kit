---
paths:
  - 'package.json'
  - 'apps/*/package.json'
  - 'packages/*/package.json'
---

# Library Decisions

> 목적: "라이브러리 X를 Y로 바꾸자"는 논의가 반복되지 않도록 **왜 지금 하지 않는가**(또는 **왜 하는가**)를 근거와 재검토 조건과 함께 기록한다.

각 후보는 다음 형식으로 서술:

- **현황** — 지금 이 레포에서 어떻게 쓰이고 있는가
- **교체 찬** — 바꿀 때 얻는 것
- **교체 반** — 지금 안 바꾸는 이유
- **비용** — small / medium / large (공수 + 회귀 리스크)
- **결정** — 유지 / 도입 / 보류
- **재검토 조건** — 어떤 상황이 되면 이 결정을 다시 연다

---

## 버전 채택 정책

<!-- kit-only:start -->

새 UI와 기반 도구는 널리 쓰이는 패키지를 선택한다. npm 사용 규모와 관리 상태, React·Node 호환 범위, 기존 공통 패키지와의 역할 중복을 확인한다. 다운로드 수는 사용자 수가 아니다.

독립 웹 앱에서만 스타일과 UI 구현을 선택한다. 기본 앱의 Tailwind와 공통 UI를 유지하고, CSS Modules 또는 Sass를 고르면 모듈 파일과 토큰을 연결한다. shadcn/ui는 Radix 기반 소스에 기존 폼과 키보드 동작을 맞추고 라이선스를 동봉한다. Material UI는 Next의 서버 렌더링과 Vite 양쪽에서 스타일 우선순위를 관리한다. Ant Design은 입력을 제어 컴포넌트로 연결해 폼 초기화와 화면 값을 동기화하고, Base UI는 기존 토큰 위에 대화상자의 키보드 동작을 제공한다. 네 구현 모두 Tailwind 유틸리티와 함께 검증한다. 외부 UI 키트가 필요 없을 때는 같은 컨트롤을 앱에 넣고 로컬 UI 패키지 링크를 제거한다.

웹 선택지의 의존성 버전은 CLI 개발 의존성과 루트 잠금 파일에서 읽는다. 설치 전에 선택한 항목만 독립 앱의 npm 잠금에 반영하고 선택하지 않은 라이브러리는 기본 앱에 추가하지 않는다. 의존성 버전을 바꾸면 포털의 배경 접근 차단, 초점 복귀, 폼 초기화와 독립 빌드를 다시 확인한다.

A2UI는 Playground와 선택한 독립 웹 앱에서만 사용한다. `@a2ui/react` 0.17.2와 `@a2ui/web_core` 0.19.0을 함께 고정한다. 0.19.1이 요구하는 Zod 3은 [Zod 보안 공지](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)의 영향 범위에 있다. 0.19.0과 Zod 4 조합의 [자동 바인딩 문제](https://github.com/a2ui-project/a2ui/issues/4941) 때문에 검색 카드와 표를 별도 화면으로 등록하고 결과 표에서 검증한 `/rows` 데이터를 구독한다. 독립 Admin의 Vite와 Webpack을 선택한 Next 앱은 `scripts/a2ui-zod.cjs`로 `@a2ui/web_core`의 두 모듈에만 `ZodEffects` 생성자 확인을 적용한다. SDK 원본이 예상과 다르면 변환을 중단한다. 버전 변경 시 호환 처리의 필요성, 의존성 감사, 자동 바인딩·카탈로그 함수, 이벤트 검증과 표 갱신을 확인한다.

기본 Expo 앱은 StyleSheet와 공통 네이티브 UI를 유지한다. 생성 앱에서는 NativeWind 또는 Uniwind로 Metro를 구성하고, Paper는 라이브러리로, React Native Reusables는 출처와 라이선스를 포함한 컨트롤 소스로 제공한다. NativeWind의 Tailwind 3과 Uniwind의 Tailwind 4는 peer 범위가 겹치지 않는다. 각 옵션을 별도 임시 앱에서 잠그고 기준 앱과 다른 npm 레지스트리 항목만 `packages/cli/template-assets/variants/native-registry.json`에 보관한다. 앱이나 옵션의 의존성을 갱신할 때 `npm run refresh:mobile-registry -w @frontend-kit/cli`로 세 묶음을 다시 감사하고 독립 앱의 `npm ci`와 Expo Doctor, 두 플랫폼 번들을 확인한다.

공지 홈은 `@json-render/core`와 웹·React Native 렌더러 0.24.0을 같은 버전으로 맞춘다. 공통 계약은 Zod로 유지하고 React 의존성은 각 앱에 둔다. 서버는 등록된 블록만 전달하며 임의의 컴포넌트나 동작을 내리지 않는다. SDK를 바꾸면 양 플랫폼의 표시 순서·이동·거부 사례와 Expo 중복 검사를 다시 확인한다.

Admin 편집기는 `@puckeditor/core` 0.24.3의 배치·이력 도구를 사용한다. SDK 전용 데이터는 편집 화면 안에서만 유지하며 저장과 게시는 `@frontend-kit/core/board`의 공개 구성으로 변환해 검증한다. 편집 화면을 열 때만 외부 글꼴 요청이 없는 CSS와 자바스크립트를 불러온다. SDK나 번들 구성이 바뀌면 초기 경로, 끌어서 이동, 키보드, 두 탭의 편집 충돌과 미리보기 화면을 확인한다.

공지 초안은 `@ag-ui/client`·`@ag-ui/core`·`@ag-ui/encoder` 1.0.8로 흐름을 재현한다. 브라우저의 모의 전송 계층에서 중단과 승인 후 재개를 확인하며, A2UI는 검증된 미리보기만 표시한다. SDK를 갱신하면 실행·승인 식별자 일치, 중복 및 늦은 응답 거부, 승인 전 저장 금지를 다시 검사한다.

공개 공지 도구는 `@modelcontextprotocol/client`·`core`·`server` 2.6.0과 `@modelcontextprotocol/ext-apps` 2.2.0을 개발 의존성으로만 사용한다. 로컬 표준 입출력 서버와 별도 출처로 격리된 화면이 공개 목록·상세 두 도구만 주고받는다. SDK를 갱신하면 공개 계약 검증, 도구 허용 목록, 화면 리소스와 외부 요청 차단을 다시 검사한다.

OpenUI 비교 화면은 `@openuidev/react-lang` 1.4.2와 A2UI에 같은 로컬 자료를 전달한다. 설치 시 `@openuidev/lang-core`의 통계 스크립트를 npm `allowScripts`에서 차단한다. 개발 중 CDN에서 도구를 자동으로 설치하지 않도록 SDK보다 먼저 자동 마운트 플래그를 설정한다. 내부 플래그는 버전에 의존하므로 버전 변경 시 설치 로그와 개발·배포 모드의 외부 요청을 확인한다. 비교 지표는 고정된 입력의 크기와 화면 표시 시간에만 적용한다.

키트의 Node/npm 정책은 CI·Docker 및 Dependabot에도 적용된다. Docker 이미지는 `.nvmrc`와 같은 버전으로 고정한다. `npm run setup`은 `npm ci`를 실행하고 AI 스킬은 `--skills`로 선택 설치한다. `prepare`는 Husky를 설정하며 `HUSKY=0`이면 건너뛴다.
<!-- kit-only:end -->

- 기본 개발 환경은 `.nvmrc`의 Node.js 26.13.1 LTS를 사용한다. `engines.node`는 `^24.7.0 || ^26.0.0`, `engines.npm`은 `11.20.x`다. npm은 11.20.0으로 검증한다.
- `@types/node`는 Node 런타임 메이저(26)에 맞춰 올린다.
- 설치는 `npm ci`로 재현한다. 정확한 패키지 버전은 `package-lock.json`이 정본이다.
- 운영 의존성만 설치할 때는 같은 잠금 파일로 `npm ci --omit=dev`를 실행한다.
- npm 11.20은 `allowScripts`에 기록되지 않은 의존성 install script도 실행하지만 설치할 때마다 경고한다. `package.json`의 `allowScripts`에 실행 여부를 기록한다. `esbuild`는 플랫폼 바이너리를 확인해 CLI에 연결하므로 승인한다. `fsevents`는 실행할 스크립트가 없고 `@parcel/watcher`는 `npm_config_build_from_source`일 때만 빌드하므로 거부한다. install script가 있는 의존성이 새로 생기면 `npm install-scripts ls`로 확인한 뒤 승인 또는 거부를 기록한다. `npm install-scripts prune`은 설치되지 않은 패키지의 항목도 지우므로 Linux에서 실행하면 macOS 전용 `fsevents` 항목이 빠진다. 이 항목이 없으면 macOS에서 설치할 때 다시 경고하므로 prune이 지운 `fsevents` 항목은 되돌린다.
- Next/React, Tailwind/PostCSS 플러그인, TanStack Query/devtools/ESLint 플러그인은 각 peer 범위에 맞춰 함께 갱신한다. 같은 메이저라도 타입·lint·테스트·production build를 통과해야 한다.

<!-- kit-only:start -->

- React 19는 Toast UI wrapper의 공식 peer(`^17.0.1`) 밖이다. 기존 override를 유지하며 에디터 작성·수정·저장 흐름을 실제 브라우저에서 확인한다.

<!-- kit-only:end -->

| 보류 대상    | 현재 선택과 근거                                                                                                             | 재검토 조건                        |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| TypeScript 7 | 6.0.3 유지. typescript-eslint 8.75.0의 TypeScript 지원 범위는 `>=4.8.4 <6.1.0`                                               | parser와 Next 도구 체인이 7 지원   |
| ESLint 10    | 9.39.5 유지. ESLint 9는 지원이 끝났지만 eslint-config-next 16.5.1이 쓰는 eslint-plugin-react 7.37.5 peer가 `^9.7`까지만 지원 | React 플러그인 및 커스텀 규칙 호환 |
| npm 12       | Node LTS에 동봉된 npm 11.20.0으로 설치 정책 통일                                                                             | 별도 메이저 전환 검증              |

근거: [Node LTS](https://nodejs.org/en/blog/release/v26.13.1), [Next registry](https://registry.npmjs.org/next/latest), [React registry](https://registry.npmjs.org/react/latest), [TypeScript ESLint 지원](https://typescript-eslint.io/users/dependency-versions/), [React ESLint peer](https://registry.npmjs.org/eslint-plugin-react/latest), [Next Jest 구성](https://nextjs.org/docs/app/guides/testing/jest), [ESLint 지원 정책](https://eslint.org/version-support).

---

<!-- kit-only:start -->

## 의존성 보안 패치

- Toast UI Editor 3.2.3과 React wrapper 3.2.4는 보안 패치 대상 배포물을 고정하기 위해 정확한 버전으로 설치한다. 두 버전은 업스트림의 마지막 릴리스다. wrapper도 같은 에디터를 사용하도록 override한다. DOMPurify는 직접 의존성 3.5.0으로 고정하고 에디터의 전이 의존성에도 같은 버전을 적용한다.
- `apps/playground/scripts/patch-toast-ui.mjs`는 전체 설치와 운영 의존성만 설치할 때 모두 `postinstall`에서 실행된다. 에디터·뷰어의 ESM·UMD 네 파일에 내장된 DOMPurify 2.3.3을 제거한다. ESM은 설치된 DOMPurify를 import하고, UMD는 해당 버전의 CJS 구현과 라이선스를 포함한다. `customHTMLSanitizer`와 관계없이 에디터 자체의 정제 호출에도 패치가 적용된다.
- Playground의 폼 검증과 상세 화면은 `src/entities/post/lib/postHtml.ts`의 `getPostMarkup`으로 본문을 정제한다. DOMPurify의 HTML 프로필에 `style`·`form` 태그와 `style`·`hidden` 속성 금지를 추가한다. 저장·응답 시의 HTML 정제는 API 서버에서도 수행해야 한다.
- 저장된 본문은 `src/entities/post/ui/Editor.tsx`가 설치된 DOMPurify로 정제한 뒤 `setHTML`로 편집기에 넣는다. Toast UI의 `setHTML`은 정제하기 전에 현재 문서의 DOM을 만들어 본문의 이벤트 핸들러가 실행될 수 있다. `initialValue`는 Markdown으로 해석되어 코드 블록에 빈 줄이 있으면 예외를 내므로 본문 전달에 쓰지 않는다. 같은 파일이 Toast UI의 다음 동작도 보완한다.
  - 편집기가 만들 태그 이름을 정하는 `data-raw-html` 속성은 본문에서 받지 않는다.
  - `setHTML`은 `<br>`마다 블록을 새로 만든다. 편집기가 빈 블록, 이미지, 줄바꿈으로 끝나는 코드 뒤에 붙여 내보내는 블록 끝의 `<br>`은 지우고, 블록 안의 `<br>`은 공백(코드에서는 줄바꿈)으로 바꿔 넣는다.
  - 편집기가 내보낸 HTML은 링크 주소가 한 겹 더 이스케이프되어 있어 폼에 넘기기 전에 되돌린다.
  - 편집기가 처음 채우는 내용, 폼에서 넣는 본문, 모드 전환이 만드는 변환은 플러그인으로 실행 취소 이력에서 뺀다.
  - React 래퍼는 편집기 인스턴스를 해제하지 않는다. `Editor`가 마운트 시 인스턴스를 보관하고 레이아웃 효과의 정리 단계에서 `destroy()`를 호출해 문서 이벤트 리스너를 제거한다.
- 패치는 Playground와 React Editor의 실제 에디터 해석 위치가 같은지, 설치된 DOMPurify가 `apps/playground/package.json`의 버전인지 확인하고 패치 전후의 에디터·뷰어와 앱·에디터가 각각 사용하는 DOMPurify의 ESM·CJS 배포물 SHA-256을 검증한다. 예상하지 못한 파일에서는 실패한다. 반복 실행은 안전하다. Playground의 `predemo`·`predev`·`prebuild`와 키트 루트의 `prebuild`도 적용 상태를 검사한다. 루트 검증은 Turbo cache hit에서도 실행된다. `--ignore-scripts`로 설치했다면 `npm run postinstall`을 실행해야 한다. Docker는 설치 전에 패치 스크립트를 복사한다.
- Toast UI 또는 DOMPurify 버전을 올릴 때는 루트 `package.json`의 `overrides`를 같은 버전으로 바꾸고 패치의 해시와 정제 동작을 함께 검증한다. `npm test`의 에디터 보안·HTML 왕복 테스트, 실제 브라우저의 작성·수정·저장, 타입·lint·production build를 통과해야 한다. CI는 `npm audit`으로 운영 및 개발 의존성을 검사한다.
- Playground의 개발 의존성 `parse5` 8.1.1은 데모와 mock의 게시글 본문 검색에서 HTML을 텍스트로 변환한다. HTML 정제 용도로 사용하지 않는다.
- 설치 패치가 해시를 고정한 `@toast-ui/editor`와 `dompurify`, 에디터와 함께 올리는 `@toast-ui/react-editor`는 Dependabot의 버전·보안 묶음에서 제외해 개별 PR로 받는다(`.github/dependabot.yml`). 에디터나 DOMPurify의 새 버전에서는 설치 패치가 실패하므로 그 PR은 해시를 다시 고정하기 전까지 CI를 통과하지 못하고, 다른 의존성의 묶음 업데이트는 막지 않는다.

<!-- kit-only:end -->

## 공통 의존성 보안

- [minimatch 컴파일 시간 증폭](https://github.com/advisories/GHSA-p9q2-3w37-w9wr) 및 [캐시 메모리 점유](https://github.com/advisories/GHSA-69rp-mmxg-f33g)는 `>=7 <11.0.25`의 override로 11.0.31을 적용한다. 3.x 소비자는 기존 API를 유지한다. [glob의 ignore 우회](https://github.com/advisories/GHSA-w4g8-mp59-hhc3)와 [하위 항목 노출](https://github.com/advisories/GHSA-ph72-6qx5-m2gq)은 `>=9 <15.0.14`에 15.0.20을 적용한다. Jest와 test-exclude가 선언한 10·13 대신 15가 설치되므로 버전을 바꾸면 커버리지를 포함한 테스트를 다시 실행한다.
- [cross-spawn 취약점](https://github.com/advisories/GHSA-w3gc-668g-rf8f)은 7.1.1 이상, [ws 압축 해제 서비스 거부](https://github.com/advisories/GHSA-8862-65x6-997w)와 [이벤트 루프 차단](https://github.com/advisories/GHSA-25qv-j4h4-x525)은 8.23.4를 적용한다. 범위를 지정하지 않은 override라서 7.x를 선언한 소비자를 포함해 모든 ws 소비자에 8.x가 설치된다. [parse5 서비스 거부](https://github.com/advisories/GHSA-wp8c-jm64-5g84)는 `>=7 <8.1.1`의 override로 8.1.1을 적용한다. Jest가 쓰는 jsdom 26은 7.x를 요구하므로 범위를 벗어난 버전이다. Jest·test-exclude 및 상위 소비자가 수정 버전을 채택하면 override 제거를 검토한다.
- `npm audit`으로 운영 및 개발 의존성을 확인한다.

## 결정 요약

| 후보                                                  | 결정                       | 재검토 조건                                     |
| ----------------------------------------------------- | -------------------------- | ----------------------------------------------- |
| [Jest → Vitest](#jest--vitest)                        | **유지 (Jest 30)**         | 앱별 테스트 파일 > 30 또는 CI 테스트 시간 > 3분 |
| [폼/API 런타임 검증: Zod](#zod)                       | **유지**                   | 스키마 코드가 번들 사이즈 경보를 유발할 때      |
| [`classnames` → `clsx`](#classnames--clsx)            | **제거 (사용처 없음)**     | 복잡한 조건부 스타일·variants가 필요할 때       |
| [MSW 3](#msw-3)                                       | **유지**                   | —                                               |
| [Prettier + ESLint → Biome](#prettier--eslint--biome) | **유지**                   | ESLint 플러그인 호환 대란 또는 lint 시간 > 30s  |
| [HTTP client (ky/ofetch)](#http-client-kyofetch)      | **유지 (자체 `fetchApi`)** | 재시도/타임아웃/인터셉터 중 2개 이상 필요       |
| [토스트 알림: `sonner`](#토스트-알림-sonner)          | **도입**                   | 스타일 주입을 막는 CSP 요구가 생길 때           |

---

## Jest → Vitest

- **현황**: Next.js는 Jest 30 + `next/jest` SWC, `ts-node` 설정 로더, `jest-fixed-jsdom`, MSW 3 연동. `jest.config.ts`에 ESM 패키지 transformIgnore 예외(`rettime`, `until-async`, `msw`, `@msw`, `@mswjs`, `@open-draft`, `cookie`). 페이지 통합과 공통 UI 및 API 경계 테스트를 실행한다. 커버리지 60% 기준
- **교체 찬**: Vitest가 ESM 네이티브 + SWC/esbuild 기반으로 빠름. `transformIgnorePatterns` 같은 수동 튜닝 불필요. Vite 생태계와 호환
- **교체 반**:
  - Jest 30은 최신 메이저, 기능 결함 없음
  - 현재 테스트 규모에서 실행 시간 차이는 작음

<!-- kit-only:start -->

- NextAuth/Auth.js의 ESM 이슈가 Vitest로 옮긴다고 자동 해결되지 않음 (Vitest도 `deps.inline`/`server.deps` 튜닝 필요)

<!-- kit-only:end -->

- `next/jest` preset을 버려야 하므로 Next.js 공식 경로에서 벗어남
- **비용**: Medium — 설정 포팅 + 기존 테스트 검증 + CI 파이프라인 조정
- **결정**: **유지**
- **재검토 조건**: 앱별 테스트 파일 수가 30개를 초과하거나 CI에서 `npm test` 소요 시간이 3분을 넘을 때. Vitest v4 이상이 `next/jest` 수준의 공식 preset을 제공할 때

---

## Zod

- **현황**: `zod` 4와 `@hookform/resolvers` 7. 폼은 `model/form.ts`의 스키마를 `zodResolver`로 연결하고, 서버 액션은 `api/types.ts`의 요청 스키마로 입력을 확인한다. `fetchApi`는 `schema` 옵션으로 받은 응답 스키마로 API 응답을 검증해 선언한 필드만 반환한다. 요청·응답·폼 타입은 스키마에서 유도한다. 사용 규칙은 [폼 규칙](../code-style/form-patterns.md) §4와 [데이터 페칭 규칙](../architecture/data-fetching.md) §7을 따른다.
- **교체 찬**: 없음 — 폼 검증 규칙, 서버 액션 입력 확인, API 응답 검증, 타입 선언을 스키마 하나로 유지한다
- **교체 반**: N/A
- **비용**: N/A
- **결정**: **유지**
- **재검토 조건**: 폼 청크의 스키마 코드가 번들 사이즈 경보를 유발할 때 같은 패키지의 `zod/mini` 전환을 검토한다
- **함께 갱신**: `@hookform/resolvers`의 peer는 `react-hook-form ^7.55.0`, `zod ^3.25.0 || ^4.0.0`이다. 세 패키지는 이 범위에 맞춰 함께 올린다
- **적용하지 않는 곳**: API 오류 응답의 본문은 스키마로 읽지 않는다. `fetchApi`는 비정상 응답의 HTTP 상태만 `ApiError`로 전달하고, 서버 액션이 던진 오류의 메시지는 production 빌드에서 브라우저로 전달되지 않는다

---

## `classnames` → `clsx`

- **현황**: 조건부 스타일을 템플릿 리터럴로 표현하며 `classnames` 사용처가 없다.
- **결정**: **제거**. 사용하지 않는 직접 의존성을 제거하고 `clsx`나 cva를 새로 도입하지 않는다.
- **재검토 조건**: 반복되는 복잡한 클래스 조합이나 컴포넌트 variants가 생겨 템플릿 리터럴만으로 관리하기 어려울 때 검토한다.

---

## MSW 3

- **현황**: `msw` 3. `src/shared/api/mocks/testServer.ts`에서 Jest의 `setupServer`를 사용하며 API 경계와 페이지 통합을 검증한다. 사용 규칙은 [unit-testing.md](../testing/unit-testing.md) §5
- **교체 찬**: 없음 — 대안(Mirage, nock)은 모두 기능/유지보수에서 MSW에 뒤짐
- **교체 반**: N/A
- **비용**: N/A
- **결정**: **유지**
- **재검토 조건**: 없음

<!-- kit-only:start -->

- **함께 갱신**: `@msw/serve`의 peer는 `msw ^3.0.0`, `express ^5.0.0`이다. 세 패키지는 이 범위에 맞춰 함께 올린다

<!-- kit-only:end -->

- **Jest 설정**: `msw` 3과 일부 의존성은 ESM 전용이다. Jest는 CommonJS로 실행하므로 `jest.config.ts`의 transformIgnore 예외로 변환한다 ([unit-testing.md](../testing/unit-testing.md) §2)

---

<!-- kit-only:start -->

## Toast UI Editor → TipTap/Lexical

- **현황**: `@toast-ui/editor` + `@toast-ui/react-editor`. 작성·수정의 공용 `PostForm`에서 `ContentsEditor`가 `Editor`를 클라이언트 전용으로 로드한다. 게시글 상세는 정제한 HTML을 표시한다. React 19 override를 적용한다. 업스트림 저장소(nhn/tui.editor)는 2026-11-15에 유지보수 종료를 공지하고 보관되었다. 마지막 릴리스인 에디터 3.2.3과 React wrapper 3.2.4를 사용하며 내장 DOMPurify는 2.3.3 그대로다. npm 레지스트리는 두 패키지의 모든 버전을 지원 종료(deprecated)로 표시해 설치할 때 경고를 출력한다.
- **교체 찬**:
  - Toast UI 배포물의 오래된 DOMPurify는 [의존성 보안 패치](#의존성-보안-패치)로 교체한다. 상위 패키지가 수정된 정제기를 배포하기 전까지 설치 패치와 HTML 왕복 검증을 직접 유지해야 한다.
  - 번들 크기(Toast UI 3.2MB+) 큼
  - React 19 대응이 override 의존 → 장기적 리스크
  - 업스트림이 유지보수를 종료해 이후 결함·보안 수정이 제공되지 않는다
  - 현대적 대안: **TipTap**(Prosemirror, headless, 생태계 풍부), **Lexical**(Meta, 확장성 높음)
- **교체 반**:
  - 에디터 코드는 작성·수정 폼에서 동적으로 로드함
  - 에디터 교체는 API·툴바·마크다운 시리얼라이즈 전부 재작성 — 위험도 높음
  - 기능 요구사항 변화 없음 (단순 포스트 작성/표시)
- **비용**: Large (재작성 + 콘텐츠 마이그레이션 + 재테스트)
- **결정**: **유지 (보류)**
- **재검토 조건**:
  - React 19+ override가 에러를 재발시킬 때
  - 실시간 협업·멘션·임베드 같은 현재 에디터가 지원하지 못하는 기능이 요구될 때
  - 에디터 청크가 번들 사이즈 경보를 유발할 때

---

<!-- kit-only:end -->

## Prettier + ESLint → Biome

- **현황**: ESLint 9(flat config) + 5개 플러그인(`@tanstack/query`, `boundaries`, `prettier`, `simple-import-sort`, `unused-imports`) + 커스텀 룰(`comment-conventions`, `fsd-relative-imports`, `workspace/imports`) + Prettier 3. 소비 앱의 `eslint.config.mjs`가 `@frontend-kit/eslint-config` 공개 설정을 조합하고 앱 루트마다 FSD 규칙을 집행한다.
- **교체 찬**: Biome는 linter + formatter 통합 + Rust 기반 고속. 도구 수 감소
- **교체 반**:
  - Biome가 `eslint-plugin-boundaries` 같은 생태계 플러그인을 대체 못 함 → FSD 경계 강제 불가
  - `@tanstack/query` ESLint 플러그인도 마찬가지
  - Prettier 호환성 일부 미완 — 포맷 변동 시 전체 diff 노이즈
- **비용**: Medium (설정 재작성 + boundaries 룰 대체재 확보 + 전체 포맷팅 diff)
- **결정**: **유지**
- **재검토 조건**:
  - Biome가 FSD boundaries 동급 플러그인을 공식 지원
  - `npm run lint` 소요 시간이 30초를 넘을 때
  - ESLint 10+ 이 breaking change로 플러그인 호환성 대란을 일으킬 때

---

<!-- kit-only:start -->

## NextAuth v5 beta → stable

- **현황**: `next-auth: 5.0.0-beta.32`. v5 stable 미출시. 설정은 `src/app/auth/config.ts` (FSD app 레이어)
- **교체 찬**: beta 탈출 시 API 안정성 보장, 메이저 변경 위험 감소
- **교체 반**: 없음 — 현재 beta가 이미 메인 패키지
- **비용**: 릴리스 내용에 따라 다르나 통상 Small
- **결정**: **stable 릴리스 즉시 업그레이드**
- **재검토 조건**: `next-auth@5.0.0` (non-beta) 릴리스 시 `.agents/rules/infra/migration-history.md`에 업그레이드 기록 남기고 즉시 진행

---

<!-- kit-only:end -->

## HTTP client (ky/ofetch)

- **현황**: `src/shared/lib/api.ts`의 서버 전용 래퍼(`fetchApi<Response>`)와 기능별 서버 액션을 사용한다. API 경계는 [데이터 페칭 규칙](../architecture/data-fetching.md)을 따른다.
- **교체 찬**: ky/ofetch는 재시도(retry), 타임아웃, 인터셉터, 훅을 제공 → 공통 에러 처리 일원화
- **교체 반**:
  - 교체 시 서버 전용 모듈과 기능별 서버 액션의 동작을 함께 검증해야 함
  - 자동 재시도는 사용하지 않는다. 조회의 시간 제한은 내장 `AbortSignal`로 처리할 수 있다.
  - 현재 요청 정책을 구현하는 데 추가 의존성이 필요하지 않음
- **비용**: Small (래퍼 교체 자체는 쉽지만 서버 액션 동작 검증 필요)
- **결정**: **유지 (자체 `fetchApi`)**
- **재검토 조건**: 다음 중 **2개 이상**이 필요해질 때
  - 자동 재시도 (transient 에러)
  - 요청 타임아웃
  - 인증 실패 시 자동 재발급 인터셉터
  - 요청/응답 로깅 훅

---

<!-- kit-only:start -->

## 모바일과 런타임 호환 범위

- Node 24의 하한은 Admin의 선택형 로컬 API가 사용하는 [`crypto.argon2`의 최초 지원 버전](https://nodejs.org/docs/latest-v24.x/api/crypto.html#cryptoargon2algorithm-parameters-callback)이다. 하한과 최신 24.x, 기본 26에서 동일한 npm으로 워크스페이스와 생성 앱을 검사한다.
- [Expo SDK 58](https://expo.dev/changelog/sdk-58)과 Expo Router를 사용한다. React Native, React, Router, 테스트 프리셋은 [SDK가 지원하는 조합](https://github.com/expo/expo/blob/sdk-58/packages/expo/bundledNativeModules.json)을 따른다. 채택 근거와 검증은 [모바일 작업 기록](../../../docs/workflows/mobile-starter/brief.md)을 참고한다.
- 루트에는 Expo SDK가 지정한 React·React DOM을 설치해 모바일과 관련 패키지가 같은 사본을 사용하도록 한다. 웹 앱과 웹 UI는 최신 호환 패치를 각각 선언한다. Admin은 Vite의 `resolve.dedupe`, 웹 테스트는 앱 기준 매핑으로 React가 중복 실행되지 않게 한다. CLI는 앱에 가까운 잠금 버전을 우선하고 UI의 React 의존성은 독립 앱에서 peer로만 남긴다.
- SDK 권장 버전이 웹과 일치하면 설치 분리의 필요성을 재검토한다. 변경할 때는 `npm run doctor:mobile`, 양 플랫폼 번들, 웹 앱의 브라우저 동작과 독립 템플릿의 단일 React 설치를 함께 확인한다.

## Admin의 웹 스택

- 관리자 앱에서 회원과 게시글을 관리한다. 기본 모드는 인증이나 API 서버 없이 정적 파일만으로 실행한다.
- Vite와 React Router Data Mode로 라우트 단위 로딩과 URL 상태를 관리한다. Tailwind CSS와 공통 UI에 Lucide 아이콘을 붙인다. TanStack Table은 정렬과 페이지 계산을 맡고 표 마크업은 앱이 관리한다. 마크다운은 React Markdown과 remark-gfm으로 미리 본다. 원시 HTML 실행과 외부 이미지 로딩을 허용하지 않는다. Playground의 Toast UI 사용 범위는 그대로 둔다.
- 기존 폼·검증·테스트 기반을 유지하고 Jest에 ts-jest ESM 변환을 사용한다. npm 배포 규모와 호환 범위는 [관리자 앱 검증 기록](../../../docs/workflows/admin-starter/brief.md)에 있다. 선택형 API는 [Vite의 개발·미리보기 미들웨어](https://vite.dev/guide/api-plugin.html#configurepreviewserver)와 Node HTTP를 사용한다. 목록은 URL에 따라 한 페이지씩 조회하며 별도 캐시를 유지하지 않는다.
- 실제 브라우저에서 모드별 탐색, 로그인, 지연 응답과 여러 탭 동작을 확인하기 위해 [Playwright](https://playwright.dev/docs/browsers)를 Admin 개발 의존성으로 사용한다. 브라우저 설치는 별도 단계다.

## npm workspaces + `packages/eslint-config`

- **현황**: npm workspaces와 Turbo 2.11.17을 사용한다. 세 웹 앱이 웹 UI를, Mobile이 네이티브 UI를 사용한다. 색상은 네 앱에서 공유하고 이름 검증은 Starter와 Mobile에서 공유한다. CLI는 필요한 로컬 패키지의 소스와 독립 lockfile을 조립한다.
- **결정**: **도입**. 네 앱이 공통 패키지와 환경별 설정을 사용하고 검사·빌드 의존성을 Turbo가 추적한다. 원격 캐시는 연결하지 않는다. ESLint 설정 패키지의 도구와 플러그인은 키트 개발 의존성으로 선언하며, 독립 앱에 포함할 때는 해당 로컬 설정 패키지의 필요 의존성으로 조립한다. `npm ci --omit=dev`에서는 ESLint 설정의 개발 전용 의존성을 제외한다. 런타임 패키지가 요구하는 전이 의존성은 남을 수 있다.
- **재검토 조건**: 실제 사용처가 생길 때만 새로운 공유 패키지를 검토한다.

<!-- kit-only:end -->

## 토스트 알림 (sonner)

- **현황**: `sonner` 2. `@frontend-kit/ui`의 래퍼(`toast`, `Toaster`)로만 사용하고 슬라이스는 `sonner`를 직접 import하지 않는다. `unstyled` 모드에 프로젝트 토큰 유틸리티를 적용하며 알림 영역은 루트 레이아웃에 한 번 둔다. 사용 규칙은 [code-conventions.md](../code-style/code-conventions.md) §3
- **도입 찬**:
  - 네이티브 `alert()`와 달리 흐름을 막지 않고 토큰·OS 다크 모드·모션 감소 설정을 따른다
  - React 18·19를 peer로 선언하고 런타임 의존성이 없다
  - `aria-live` 알림 영역, 알림 영역으로 이동하는 단축키(Alt+T), 닫기 버튼, 스와이프 닫기를 제공한다
- **도입 반**:
  - 스타일시트를 런타임에 `<style>` 요소로 주입한다. 인라인 스타일을 금지하는 CSP에서는 이 주입이 차단된다
  - 주입된 규칙은 캐스케이드 레이어 밖이라 같은 속성의 Tailwind 유틸리티보다 우선한다. 겹치는 속성(토스트의 포커스 표시)은 `!` 유틸리티로 지정한다
- **버린 대안**:
  - `react-hot-toast` — `goober` 런타임 CSS-in-JS에 의존해 유틸리티 클래스 전용 스타일 원칙([styling.md](../code-style/styling.md) §1)과 맞지 않는다
  - 자체 구현 — 라이브 영역, 타이머 일시정지, 제스처, 포커스 처리를 직접 유지해야 한다
- **비용**: Small
- **결정**: **도입**
- **재검토 조건**: 런타임 스타일 주입을 허용할 수 없는 CSP 요구가 생기거나, 사용 중인 React 메이저에 대한 peer 지원이 끊길 때

---

## 기타 (논의 여지 있으나 본 문서에서 제외)

- **State manager (Zustand/Jotai 등)**: TanStack Query가 서버 상태를 커버하고, 현재 클라이언트 상태는 폼(RHF)과 로컬 `useState`로 충분. 도입 필요성 없음 — 복잡한 클라이언트 상태 요구가 생기면 재검토
- **Storybook**: 디자인 시스템 규모가 작음. 도입 시 유지 비용 대비 이득 불분명
- **Next.js 앱의 브라우저 테스트**는 MSW와 RTL로 페이지 통합을 검증하고 배포 전 브라우저에서 주요 흐름을 직접 확인한다. Next.js 앱에는 Playwright와 Cypress를 설치하지 않는다.

---

## 참고 자료

- 가로지르는 컨벤션: `.agents/rules/code-style/code-conventions.md`
- 데이터 페칭: `.agents/rules/architecture/data-fetching.md`
- 폼: `.agents/rules/code-style/form-patterns.md`

<!-- kit-only:start -->

- 인증: `.agents/rules/architecture/auth.md`

<!-- kit-only:end -->

- 스타일링: `.agents/rules/code-style/styling.md`
- 테스팅: `.agents/rules/testing/unit-testing.md`
- FSD: `.agents/rules/architecture/fsd-architecture.md`

<!-- kit-only:start -->

- 의존성 마이그레이션 이력: `.agents/rules/infra/migration-history.md`

<!-- kit-only:end -->
