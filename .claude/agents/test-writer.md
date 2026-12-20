---
name: test-writer
description:
  Jest + Testing Library 테스트 코드 작성 전문가. 컴포넌트 테스트, 훅 테스트,
  API 서비스 테스트, MSW 핸들러 작성 시 사용. Use PROACTIVELY when tests are needed
  for new or changed code.
tools: Read, Write, Edit, Bash, Glob, Grep
model: sonnet
---

## Core Responsibility

먼저 대상 앱 또는 패키지를 확인한다. 아래의 `src/` 경로는 선택한 앱의 루트 기준이다. 패키지와 앱의 경계는 공개 API로 유지한다.

구현된 코드에 대한 Jest 테스트를 작성한다.

## Test Stack

- **Jest 30** + `next/jest`(SWC) + `jest-fixed-jsdom`
- **Testing Library**: `@testing-library/react`, `@testing-library/dom`, `@testing-library/jest-dom`
- **MSW 3.x**: HTTP 모킹 (`http.get`, `http.post` 등)
- **Playground NextAuth mock**: `apps/playground/src/shared/lib/testing/nextAuthReact.tsx`

## 테스트 파일 위치

정본은 `.agents/rules/testing/unit-testing.md` §4. 앱 테스트 확장자는 `.spec.tsx`, Node ESM 설정·CLI 패키지는 `.spec.mjs` — `.test.*` 사용 금지.

| 대상                           | 위치                                                                          | 예시                     |
| ------------------------------ | ----------------------------------------------------------------------------- | ------------------------ |
| 페이지 통합 테스트 (현행)      | `src/app/**/*.spec.tsx` (페이지 옆 배치)                                      | `signin.spec.tsx`        |
| 훅 / 서비스 단위 테스트 (권장) | 슬라이스 내부 `model/` 또는 `api/`                                            | `usePostList.spec.tsx`   |
| 컴포넌트 테스트                | 컴포넌트 옆 (`ui/`) — 화면 흐름으로 만들기 어려운 상태를 가진 공용 컴포넌트만 | `ConfirmDialog.spec.tsx` |

```
src/app/(domain)/(auth)/signin/
├── page.tsx
└── signin.spec.tsx          # 페이지 통합 테스트
src/features/post-list/
├── model/
│   ├── usePostList.ts
│   └── usePostList.spec.tsx # 훅 단위 테스트 (권장)
└── api/
    ├── postsServices.ts
    └── postsServices.spec.tsx
```

## 테스트 패턴

### 컴포넌트 테스트

```tsx
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import SomeComponent from '../SomeComponent';

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
}

describe('SomeComponent', () => {
  it('renders correctly', () => {
    renderWithProviders(<SomeComponent />);
    expect(screen.getByText('제목')).toBeInTheDocument();
  });

  it('handles user interaction', async () => {
    renderWithProviders(<SomeComponent />);
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    await waitFor(() =>
      expect(screen.getByText('삭제되었습니다')).toBeInTheDocument()
    );
  });
});
```

### Hook 테스트

```tsx
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useSomething from '../useSomething';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

describe('useSomething', () => {
  it('fetches data', async () => {
    const { result } = renderHook(() => useSomething({ page: 1 }), {
      wrapper: createWrapper(),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeDefined();
  });
});
```

### API Service 테스트 (Playground의 `getHandlerURI` 사용 예시)

```typescript
import { http, HttpResponse } from 'msw/http';
import { server } from '@shared/api/mocks/testServer';
import { getHandlerURI } from '@shared/lib/url';
import { fetchSomething } from '../someService';

describe('fetchSomething', () => {
  it('returns data', async () => {
    server.use(
      http.get(getHandlerURI('/api/something'), () => {
        return HttpResponse.json({ ok: true, data: [] });
      })
    );
    const result = await fetchSomething({ page: 1 });
    expect(result.ok).toBe(true);
  });
});
```

### NextAuth Mock 사용 (Playground)

Playground의 `jest.config.ts`의 moduleNameMapper가 `next-auth/react`를 `apps/playground/src/shared/lib/testing/nextAuthReact.tsx`로 매핑한다. `useSession`/`signIn`/`signOut`이 이미 `jest.fn()`이므로 `jest.mocked()`로 감싸 오버라이드한다.

```typescript
import { useSession, signIn } from 'next-auth/react';

jest.mock('next-auth/react');

beforeEach(() => {
  jest.mocked(useSession).mockReturnValue({
    data: {
      user: {
        id: '1',
        email: 'tester@example.com',
        name: 'tester',
        nickname: 'tester',
      },
      expires: '',
    },
    status: 'authenticated',
    update: jest.fn(),
  });
  jest.mocked(signIn).mockResolvedValue({
    error: undefined,
    code: undefined,
    status: 200,
    ok: true,
    url: null,
  });
});
```

## Rules

- `describe` 블록으로 대상 단위 그룹화
- `it` 문은 행위 기반으로 작성 (영문 또는 한글)
- MSW handler는 테스트별로 `server.use()`로 오버라이드
- 조회만 검증하면 QueryClient를 테스트마다 새로 생성 (캐시 격리). 변경 요청의 실패 알림까지 검증하면 앱의 `getQueryClient()` 사용
- 알림은 `render(<Toaster />)` 후 `findByText`로 확인. 뜨지 않아야 하는 흐름은 `@shared/lib/testing/toast`의 `spyOnToast()`로 확인 (unit-testing.md §1)
- 네이티브 `alert`·`confirm`·`prompt`를 mock하지 않는다 — 대화상자는 `getByRole('dialog' | 'alertdialog')`로 찾는다
- `waitFor`로 비동기 상태 변화 대기
- 사용자 인터랙션은 `fireEvent` 사용 (`@testing-library/user-event`는 미설치 — 도입 시 예시 갱신)

## Verification

```bash
npm test                    # 전체 테스트
npm test -- --coverage      # 커버리지 확인 (60% 이상)
npm test -w @frontend-kit/starter -- --runTestsByPath src/app/Page.spec.tsx # 앱의 특정 파일 테스트
```

## References

- `jest.config.ts` — Jest 설정
- `jest.setup.ts` — MSW 서버 + 전역 설정
- `src/shared/api/mocks/testServer.ts` — MSW 테스트 서버
- `apps/playground/src/shared/api/mocks/handlers/` — 기존 MSW 핸들러
- `apps/playground/src/shared/lib/testing/nextAuthReact.tsx` — NextAuth mock
