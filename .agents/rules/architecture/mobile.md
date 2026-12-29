---
paths:
  - 'apps/mobile/**'
  - 'packages/ui-native/**'
  - 'src/**'
  - 'tests/**'
---

# 모바일 개발 규칙

## 경로와 상태

- Expo Router는 `src/app/`의 파일을 경로로 사용한다. 경로에는 화면 선택과 이동만 둔다. 루트 레이아웃은 편집 상태를 제공하고 `anchor`를 `index`로 지정한다. `/preview`에 직접 진입해도 편집으로 돌아갈 수 있어야 한다.
- `src/views/`가 화면을 조합한다. `src/features/project-preview/`가 입력값과 검증을 마친 미리보기를 앱 메모리에 보관한다. 앱을 재시작하면 기본값을 사용한다. 이름과 소개를 주소나 로그에 기록하지 않는다.
- 앱 내부는 [FSD 규칙](fsd-architecture.md)을 따른다. 슬라이스 진입점은 `index.ts`다. 슬라이스 밖의 자산도 `@shared/assets/`처럼 앱에 설정된 경로 별칭을 사용한다.

## 공통 패키지와 화면

- 이름 검증은 `@frontend-kit/core`의 `ProjectNameFormSchema`와 `PROJECT_NAME_DEFAULT_VALUES`를 확장한다. Zod 스키마와 기본값은 `model/form.ts`, 폼 연결은 `model/useProjectForm.ts`, 입력은 `ui/ProjectForm.tsx`에 둔다. `Controller`에서 입력의 `ref`, `value`, `onChangeText`, `onBlur`를 연결한다.
- `@frontend-kit/ui-native`는 React Native만 사용하며 라우터와 업무 로직을 포함하지 않는다. 색은 `@frontend-kit/tokens` 기반의 `usePalette()`로 읽는다. 화면의 안전 영역과 키보드 여백, 긴 한글과 글자 크기 변경을 고려한다. 웹 CSS와 DOM 전용 API를 가져오지 않는다.
- 동작에는 이름과 역할을, 선택·처리 중인 항목에는 현재 상태를 제공한다. 터치 영역은 최소 48 단위로 확보한다. 확인창은 Android 뒤로 가기와 화면 읽기의 닫기 동작을 취소로 처리한다. 입력 오류는 필드에, 일시적인 완료 알림은 `Toast`에 표시한다.
- Expo SDK와 React Native, React의 호환 범위를 함께 확인한다. 앱에서 해석되는 React와 렌더러를 일치시키고 `npm run doctor`로 버전 및 중복 모듈을 검사한다.

<!-- kit-only:start -->

## 공지 조회

공개 공지 경로는 `/board`, `/notices`와 `/notices/[id]`다. 공지 홈의 구성과 목록은 [공개 계약](data-fetching.md#공지-api와-화면)을 사용한다. `entities/notice`에서 `@frontend-kit/core/notices` 계약으로 주소와 응답을 검증한다. `EXPO_PUBLIC_NOTICE_API_URL`은 공개된 HTTP(S) 원점만 받는다. 요청에 인증 정보를 붙이지 않는다. 화면이 바뀌거나 15초가 지나면 요청을 취소하며, 이전 응답으로 새 화면을 덮지 않는다.

<!-- kit-only:end -->

## 검증

- `tests/*.spec.tsx`에서 Jest와 React Native Testing Library로 검증한다. 경로 이동은 `expo-router/testing-library`의 `renderRouter`에 실제 `src/app` 경로를 넘긴다. 공통 UI 소스까지 포함한 커버리지 네 지표가 각각 60% 이상이어야 한다.
- `npm run build`는 Metro로 iOS·Android용 JavaScript와 자산을 각각 `build/ios`, `build/android`에 내보낸다. 실제 기기에서는 키보드가 표시된 상태의 편집, 안전 영역, 뒤로 가기, 테마 전환, VoiceOver와 TalkBack을 별도로 확인한다.
