---
name: feature-dev
description: FSD 기능 구현 전문가. 슬라이스 생성, 컴포넌트/훅/API 서비스 구현,
  TanStack Query 훅, React Hook Form 연동 시 사용. Use PROACTIVELY when implementing
  features, entities, views, or UI components.
tools: Read, Write, Edit, Bash, Glob, Grep
model: sonnet
---

## Core Responsibility

먼저 대상 앱 또는 패키지를 확인한다. 아래의 `src/` 경로는 선택한 앱의 루트 기준이다. 패키지와 앱의 경계는 공개 API로 유지한다.

fsd-architect의 설계에 따라 슬라이스와 코드를 구현한다.

## 슬라이스 구조

```
src/features/<domain>-<action>/
├── ui/            # React 컴포넌트
├── model/         # 훅, 상태, 폼 타입
├── api/           # fetch 함수, 요청/응답 타입
├── lib/           # 로컬 헬퍼 (비공개)
├── config/        # 상수, 설정값
└── index.ts       # Public API (외부 노출 심볼만)
```

비어 있을 세그먼트는 만들지 않는다. 새 슬라이스는 반드시 index.ts를 함께 생성한다.

## 구현 패턴

### TanStack Query Hook (model/)

```typescript
import { useQuery } from '@tanstack/react-query';
import { fetchSomething } from '../api/someService';

export default function useSomething(params: SomeReq) {
  return useQuery({
    queryKey: ['something', params],
    queryFn: () => fetchSomething(params),
  });
}
```

### Mutation Hook (model/)

```typescript
import { toast } from '@frontend-kit/ui';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import { fetchDeleteSomething } from '../api/someService';

export default function useDeleteSomething(id: number) {
  const router = useRouter();
  return useMutation({
    mutationFn: () => fetchDeleteSomething({ id }),
    meta: { errorMessage: '삭제하지 못했습니다.' },
    onSuccess: () => {
      toast.success('삭제했습니다.');
      router.push('/');
    },
  });
}
```

실패 알림은 훅에 두지 않는다 — `meta.errorMessage`를 주면 `QueryClient`가 알린다. 네이티브 `alert()`·`confirm()`·`prompt()`는 금지이며 확인은 `@frontend-kit/ui`의 `ConfirmDialog`를 쓴다 (`.agents/rules/code-style/code-conventions.md` §3).

### API Service (api/)

요청·응답은 `api/types.ts`에 Zod 스키마로 선언하고 타입을 유도한다. 서버 액션은 요청 스키마로 입력을 확인하고 `fetchApi`의 `schema` 옵션으로 응답을 검증한다 (`.agents/rules/architecture/data-fetching.md` §7).

```typescript
// Playground의 api/types.ts 예시
import { ApiResponseSchema } from '@shared/api/types';
import { z } from 'zod';

export const SomeReqSchema = z.object({ page: z.int().positive() });
export type SomeReq = z.infer<typeof SomeReqSchema>;

export const SomeResSchema = ApiResponseSchema.extend({
  data: z.array(z.object({ id: z.number(), title: z.string() })),
});
export type SomeRes = z.infer<typeof SomeResSchema>;
```

```typescript
// api/someService.ts
'use server';

import { fetchApi } from '@shared/lib/api';

import { SomeReq, SomeReqSchema, SomeRes, SomeResSchema } from './types';

export const fetchSomething = async (req: SomeReq): Promise<SomeRes> => {
  const parsed = SomeReqSchema.safeParse(req);
  if (!parsed.success) {
    throw new Error('조회 조건을 확인해 주세요.');
  }

  const params = new URLSearchParams({ page: String(parsed.data.page) });
  return fetchApi(`/api/something?${params}`, {
    method: 'GET',
    schema: SomeResSchema,
  });
};
```

### React Hook Form (model/)

검증 규칙과 문구는 `model/form.ts`의 스키마에 두고 `zodResolver`로 연결한다. `register()` 인라인 룰은 쓰지 않는다 (`.agents/rules/code-style/form-patterns.md` §4).

```typescript
// model/form.ts
import { z } from 'zod';

const titleRequired = '제목을 입력해 주세요.';

export const SomeFormSchema = z.object({
  title: z.string(titleRequired).min(1, titleRequired),
});
export type SomeFormInput = z.input<typeof SomeFormSchema>;
export const SOME_DEFAULT_VALUES: SomeFormInput = { title: '' };
```

```typescript
// model/useSomeForm.ts
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import {
  SOME_DEFAULT_VALUES,
  type SomeFormInput,
  SomeFormSchema,
} from './form';

export default function useSomeForm() {
  return useForm<SomeFormInput>({
    defaultValues: SOME_DEFAULT_VALUES,
    resolver: zodResolver(SomeFormSchema),
  });
}
```

### Client Component (ui/)

```tsx
'use client';
// 'use client'는 useState, useEffect, 이벤트 핸들러, 브라우저 API 사용 시에만
```

### Public API (index.ts)

```typescript
export { default as SomeComponent } from './ui/SomeComponent';
export { default as useSomething } from './model/useSomething';
export type { SomeReq, SomeRes } from './api/types';
```

## Rules

- `@<layer>/*` alias만 사용, 슬라이스 간 상대경로 금지
- 역방향 import 금지 (shared가 features import 등)
- 동일 레이어 슬라이스 간 import 금지
- deep import 금지 (index.ts 통해서만)
- 'use client'는 필요한 곳에만, 최대한 잎 노드로
- DOM 의존 컴포넌트(Editor 등)는 barrel export에서 제외

## References

- `.agents/rules/architecture/fsd-architecture.md` — FSD 전체 규칙
- `apps/playground/src/features/post-list/` — feature 참조 구현
- `apps/playground/src/entities/post/` — entity 참조 구현
- `src/shared/lib/api.ts` — API wrapper
- `src/shared/api/tanstack-query/client.ts` — Query 설정
