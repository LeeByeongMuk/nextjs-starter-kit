---
paths:
  - 'apps/*/src/**/api/**'
  - 'apps/*/src/**/model/**'
  - 'apps/*/src/shared/lib/api.ts'
---

# Data Fetching Guide

경로 `src/…`와 앱 설정 파일은 현재 작업하는 앱의 루트에서 해석한다.

> 대상: **TanStack Query v5** + `src/shared/lib/api.ts`의 `fetchApi` 래퍼
> 상위 문서: [`.agents/rules/code-style/code-conventions.md`](../code-style/code-conventions.md)

<!-- kit-only:start -->

## 공지 API와 화면

Admin의 로컬 API는 `GET /api/notices`와 `GET /api/notices/:id`에서 게시 중인 공지만 공개한다. 관리 화면에서는 서버 세션의 `role`로 편집 권한을 판단한다. `viewer`는 회원과 게시글의 관리용 목록과 상세를 읽을 수 있고, 변경 요청은 서버가 거절한다. 관리자만 편집 중인 글을 복원한다.

`GET /api/board`는 게시한 구성과 공개 공지 첫 페이지를 한 응답으로 묶는다. 두 앱의 `/board`는 `@frontend-kit/core/board`로 전체 응답을 검사한 뒤 등록한 네 가지 구성 요소만 렌더링한다. 링크는 앱에서 정한 목적지로만 연결한다.

Admin `/board`의 구성 편집은 `entities/board`가 버전과 변경 유형을 검증한다. `/api/board/editor`의 초안·이력 조회와 변경은 관리자 전용이다. 변경 요청은 저장 직전에도 권한과 직전 버전을 확인하고 버전이 다르면 `409`를 반환한다. 복원은 초안만 바꾸며 `publish` 요청만 공개 버전을 올린다. 최근 게시본을 최대 10개 유지한다. 기본 모드에서는 같은 계약으로 브라우저 안에만 저장한다.

공개 계약의 원본은 `packages/core/src/notices.ts`와 `packages/core/src/board.ts`다. 필드를 바꾸면 `npm run generate:notices`로 `docs/contracts/`의 [OpenAPI](../../../docs/contracts/notices.openapi.json)와 [타입](../../../docs/contracts/notices.d.ts)을 갱신하고 `npm run check:notices`로 일치 여부를 검증한다. Starter는 서버에서 `fetchApi`에 스키마와 `cache: 'no-store'`를 지정한다. [모바일 조회](mobile.md#공지-조회)는 같은 계약을 쓰고 서버 세션과 분리한다.

## Admin의 두 가지 저장 방식

목록 조건과 상세 대상은 React Router의 URL에 둔다. 기본 모드에서는 `src/shared/ui/data-list/`가 입력 데이터에서 조건을 적용하고 TanStack Table로 정렬과 페이지를 계산한다. 더 보기는 화면에 표시할 행을 누적한다.

`entities/member`와 `entities/post`가 `shared/lib/collection.ts`로 같은 출처의 패키지별 `localStorage`에 접근한다. Zod로 읽기와 쓰기 형식을 검사하고 저장 직전에 최신 값을 읽는다. 손상된 값은 자동으로 덮어쓰지 않는다.

API 모드에서는 `src/features/session-access`가 세션을 확인한 뒤 관리 화면을 연다. `src/shared/api/admin.ts`에서 같은 출처로 요청한다. `src/entities/*/api`는 도메인 스키마를 지정하고, `src/shared/api/resource.ts`는 서버의 응답과 행 버전을 검증한다. 목록 조건이나 화면이 바뀌면 이전 조회를 취소한다. 세션·목록·상세 조회는 응답 본문까지 15초로 제한한다. 변경 요청은 시간 제한이나 자동 재시도를 적용하지 않는다. 변경이 성공하면 해당 목록에 알려 새로 조회한다. 상세 화면을 이미 닫았어도 목록은 갱신한다.

서버가 검색과 정렬을 마친 뒤 한 페이지를 반환하며, `DataList`는 해당 행을 다시 자르지 않는다. `src/app/api/`의 옵션과 오류 처리는 [독립 앱에 포함하는 API 계약](../../../packages/cli/template-assets/admin/rules/architecture/data-fetching.md)에 정리한다. 아래의 서버 액션·Query 규칙은 Next.js 앱에 적용한다.

<!-- kit-only:end -->

## 1. 계층 분리

| 경계                   | 사용 수단                                                                |
| ---------------------- | ------------------------------------------------------------------------ |
| Server Component (RSC) | 기능별 서버 조회 함수 또는 응답 스키마를 지정한 `fetchApi()`             |
| Client Component       | TanStack Query 훅 (`useQuery` / `useMutation`)에서 기능별 서버 액션 호출 |
| RSC → Client 전달      | RSC에서 받은 데이터를 Client 훅의 `initialData`로 hydrate                |

RSC에서 TanStack Query 사용 금지 — 의존 에러와 dehydrate boundary 관리 복잡도 때문. 대신 `fetchApi`로 직접 패칭.

---

## 2. 훅 위치 (FSD 레이어와의 관계)

- **여러 슬라이스에서 공용** → `src/entities/<e>/model/`
  - 예: `useDeletePost` → `src/entities/post/model/useDeletePost.ts`
- **특정 feature 전용** → `src/features/<slice>/model/`
  - 예: `usePostList` → `src/features/post-list/model/usePostList.ts`

슬라이스 격리 규칙(`.agents/rules/architecture/fsd-architecture.md` §4) 위반 시 — 한 feature의 훅을 다른 feature가 import 하려 하면 — 훅을 `entities`로 끌어내려 공유한다.

---

## 3. 네이밍

| 종류     | 패턴                                     | 예시                                              |
| -------- | ---------------------------------------- | ------------------------------------------------- |
| Query    | `use<Entity>` 또는 `use<Entity><Action>` | `usePost`, `usePostList`                          |
| Mutation | `use<Action><Entity>`                    | `useCreatePost`, `useUpdatePost`, `useDeletePost` |

---

## 4. 쿼리키 구조 (표준)

**`[entity, paramsObject]`** 형태로 고정. 파라미터는 **항상 객체로 감싼다** — 추후 필드가 늘어도 키 구조가 깨지지 않음.

```ts
// 리스트 (엔티티 복수형)
useQuery({ queryKey: ['posts', { ...searchFilters, userId }], ... });

// 단건 (엔티티 단수형)
useQuery({ queryKey: ['post', { id, userId }], ... });
```

<!-- kit-only:start -->

게시글 목록과 상세는 세션 확인 후 조회한다. 비로그인은 `userId: null`을 쓰며, 계정을 바꾸면 새 계정의 조회 키로 전환한다. 목록이나 상세 조회가 오프라인으로 일시 중지되면 캐시에 이전 응답이 남아 있어도 글과 편집 동작을 숨기고 연결 대기를 표시한다.
<!-- kit-only:end -->

---

## 5. Mutation 콜백

- 훅의 `onSuccess`에서 `toast.success(...)`로 완료를 알리고 변경된 목록과 상세 캐시를 무효화한다. 사용자가 요청 화면을 떠난 뒤에도 현재 보고 있는 데이터가 갱신된다.
- 화면 이동은 `mutate` 또는 `mutateAsync`를 호출할 때 넘기는 `onSuccess`에서 처리한다. 훅에 라우팅을 두면 늦게 끝난 요청 때문에 다른 화면으로 이동할 수 있다.
- 실패 알림은 훅에 두지 않는다. `meta.errorMessage`에 문구를 지정하면 `QueryClient`의 `MutationCache`가 `toast.error`로 알린다. 문구를 지정하지 않으면 기본 문구로 알린다.
- `MutationCache`는 변경 요청을 시작할 때 표시 중인 알림을 닫는다. 알림 규칙은 `.agents/rules/code-style/code-conventions.md` §3을 따른다.

<!-- kit-only:start -->

Playground의 게시글 변경은 `@entities/post`의 `invalidatePostQueries`를 사용한다. 삭제 시에는 `deleted: true`를 전달한다. 같은 글의 진행 중인 조회를 취소하고 모든 계정의 기존 상세 캐시를 `null`로 비운 뒤 무효화한다. 삭제가 진행 중일 때 요청을 보낸 화면에서는 수정 링크를 숨기고 삭제 버튼에 포커스를 유지한 채 중복 요청을 막는다. 같은 글을 다시 연 화면에서는 본문과 편집 버튼을 숨긴다. 두 화면 모두 삭제를 위해 연결을 기다리는 상태와 요청을 처리 중인 상태를 구분해 표시한다. 실패하면 다시 표시하고 성공하면 추가 조회 없이 글이 없음을 알린다. 같은 방문에서 세션 확인이 끝나도 삭제 상태를 유지하고, 다음 방문에서는 다시 조회한다. 삭제 요청을 보낸 화면만 이동한다.

```ts
// src/features/post-create/model/useCreatePost.ts
useMutation({
  mutationFn: (req: CreatePostReq) => fetchCreatePost(req),
  meta: { errorMessage: '게시글을 등록하지 못했습니다.' },
  onSuccess: (res, _req, _result, { client }) => {
    invalidatePostQueries(client, res.data.id);
    toast.success('게시글을 등록했습니다.');
  },
});

// src/views/post-create/PostCreateView.tsx
mutateAsync(input, { onSuccess: res => router.push(`/post/${res.data.id}`) });
```

<!-- kit-only:end -->

---

## 6. QueryClient 설정

`src/shared/api/tanstack-query/client.ts` **한 곳에서만** 변경. 개별 훅이나 Provider에서 `new QueryClient()` 생성 금지 — 캐시를 격리하려는 테스트는 예외다 ([`unit-testing.md`](../testing/unit-testing.md) §6).

변경 요청의 실패 알림과 `meta` 타입(`errorMessage`)도 이 파일의 `MutationCache`와 `Register` 선언이 정의한다. 직접 만든 `QueryClient`에는 이 알림이 적용되지 않는다.

---

## 7. `fetchApi` 래퍼

- `src/shared/lib/api.ts`는 `server-only` 모듈이다. 호출 시 서버 런타임의 `APP_API_URL`을 사용하고 요청 경로를 검증하며 리다이렉트를 차단한다. API를 호출하기 전에는 별도 환경변수가 필요 없다.

<!-- kit-only:start -->

- Playground의 인증이 필요한 작업에는 서버 쿠키에서 읽은 API 토큰을 전달한다.
- Playground의 `GET` 요청은 응답 본문 수신까지 15초로 제한한다. 호출자가 보낸 취소 신호와 시간 제한 중 먼저 발생한 사유로 중단한다. 변경 요청은 중단해도 API가 처리할 수 있으므로 중복 저장을 막기 위해 시간 제한과 자동 재시도를 두지 않는다.

<!-- kit-only:end -->

- API의 비정상 HTTP 응답은 상태 코드가 담긴 `ApiError`로 전달한다.
- `schema` 옵션에 응답 스키마를 주면 응답 본문을 검증해 스키마가 선언한 필드만 반환한다. 형식이 맞지 않는 응답은 `ZodError`로 거절한다. 서버 조회·서버 액션은 응답 스키마를 지정한다. 스키마 없이 호출하면 검증하지 않은 값을 `unknown`으로 반환하므로 호출부가 직접 확인한다.
- 브라우저에서 호출하는 각 `'use server'` 함수는 API 경로와 메서드를 고정한다. 동적 식별자와 입력은 `api/types.ts`의 요청 스키마로 확인해 선언한 필드만 요청에 포함하고, 응답은 응답 스키마가 선언한 화면에 필요한 필드로 제한한다. 입력이 맞지 않으면 API 요청 전에 거절한다.
- 요청 스키마는 값의 형식만 확인한다. 사용자 입력 규칙은 [폼 스키마](../code-style/form-patterns.md)가, 업무 규칙은 API가 확인한다.
- 요청의 성공 여부는 HTTP 상태로 판정한다. 성공 응답의 본문이 비어 있으면 스키마에 `undefined`를 전달한다. 화면이나 후속 동작에 필요한 값이 있을 때 해당 필드를 검증한다.

<!-- kit-only:start -->

- Playground의 가입·탈퇴와 게시글 수정·삭제는 빈 본문으로 완료할 수 있다. 프로필이나 새 게시글 식별자가 필요한 작업은 해당 필드를 검증한다.

<!-- kit-only:end -->

- 응답 스키마는 화면과 후속 동작이 쓰는 값을 요구하고 사용하지 않는 필드의 변동으로 이미 처리된 변경을 실패로 알리지 않는다.

<!-- kit-only:start -->

- 목록에는 제목과 페이지 정보가, 상세에는 제목과 본문이 필요하다. 목록 행과 등록 응답의 게시글 식별자는 상세 경로와 같은 `PostIdSchema`로 확인한다. 현재 페이지는 양의 정수, 마지막 페이지와 전체 개수는 0 이상의 정수로 받는다.
- 화면에 대체 표시가 있는 값은 비어 있어도 받는다 (분류, 작성자 이름, 닉네임, 작성일, 편집 가능 여부).
- 화면이 쓰지 않는 값은 `@shared/api/types`의 `lenient()`로 선언한다. 형식이 맞으면 전달하고, 없거나 달라도 요청을 막지 않는다 (공통 필드 `ok`·`message`, 조회수, 수정·가입 응답의 식별자). 변경 요청은 API가 이미 처리한 뒤에 응답을 검증하므로, 쓰지 않는 값 때문에 실패로 알리지 않는다.
- 되돌릴 수 없는 변경이 화면에서 확인한 대상을 향하는지는 서버 액션이 다시 확인한다. 프로필 수정·회원 탈퇴와 게시글 등록·수정·삭제는 제출한 계정과 API 토큰의 계정이 같을 때만 요청한다 ([`auth.md`](./auth.md) §5).

<!-- kit-only:end -->

- 서버 조회·서버 액션은 `fetchApi`를 통해 API에 접근한다. HTTP 클라이언트 도입 기준은 [라이브러리 결정](../infra/library-decisions.md#http-client-kyofetch)을 따른다.

---

## 8. 참고 자료

- TanStack Query 공식: https://tanstack.com/query/v5
- QueryClient: `src/shared/api/tanstack-query/client.ts`
- `fetchApi`: `src/shared/lib/api.ts`
