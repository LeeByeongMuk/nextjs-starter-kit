# 새 Next.js 프로젝트

React 19, Next.js 16 App Router, TypeScript 6, Tailwind CSS 4를 사용합니다. 루트에서 서버를 실행하면 로그인이나 별도의 API 서버 없이 첫 화면을 열 수 있습니다.

## 실행

기본 환경은 Node.js 26.13.1과 npm 11.20.0입니다. Node.js 24.7.0 이상인 24.x와 26.x를 지원하며 두 버전 모두 npm 11.20.x를 사용합니다.

다른 지원 버전을 사용할 때는 `npm --version`을 확인하세요. 11.20.x가 아니면 선택한 Node 환경에서 `npm install --global npm@11.20.0`을 실행한 뒤 `npm ci`로 설치하세요.

```sh
nvm install
nvm use
npm ci
npm run dev
```

`http://localhost:3000`에 접속합니다. 첫 화면은 `src/views/home/ui/HomeView.tsx`, 라우팅은 `src/app`에서 수정합니다. 서비스 이름 미리보기는 현재 화면에서만 동작합니다.

## 구조

- `src/app`은 Next.js 라우팅과 전역 레이아웃을 관리합니다.
- 화면과 기능은 `views → widgets → features → entities → shared` 방향으로 의존합니다. 슬라이스는 루트 `index.ts`를 공개 API로 사용합니다.
- `vendor/`에는 서비스 이름 검증을 담당하는 `@frontend-kit/core`, 웹 UI를 제공하는 `@frontend-kit/ui`, 색상을 정의하는 `@frontend-kit/tokens`와 ESLint·TypeScript 설정이 있습니다. 모든 로컬 패키지는 이 프로젝트의 `package-lock.json`으로 설치합니다.
- TanStack Query 공급자와 React Hook Form·Zod 입력 패턴을 사용합니다. 외부 API가 필요할 때 서버 환경 변수 `APP_API_URL`을 설정하고 `src/shared/lib/api.ts`의 서버 전용 `fetchApi`를 호출합니다. 초기 화면 실행에는 환경 변수가 필요 없습니다.

## 품질 검사

```sh
npm audit
npm run tsc
npm run lint
npm run prettier
npm test -- --coverage --runInBand
npm run build
npm start
```

Jest와 Testing Library, MSW를 사용합니다. 테스트의 네 가지 커버리지 지표는 모두 60% 이상이어야 합니다. [에이전트 지침](AGENTS.md) 및 [프로젝트 규칙](.agents/rules/)에 코드 배치와 품질 기준이 있습니다.
