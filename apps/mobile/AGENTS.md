# 모바일 앱 에이전트 지침

한국어로 답한다. 코드 배치와 검증은 프로젝트 루트의 `.agents/rules/architecture/mobile.md`를 우선한다.

- `src/app`에는 Expo Router 경로와 레이아웃만 둔다. 화면은 `views`, 편집과 미리보기는 `features/project-preview`의 공개 API로 연결한다.
- `@frontend-kit/core`의 이름 스키마와 기본값을 사용한다. React Hook Form에 `defaultValues`를 지정하고 `Controller`로 네이티브 입력을 연결한다.
- `@frontend-kit/ui-native`에서 UI와 `usePalette`를 가져온다. 안전 영역과 큰 글자, 키보드, 화면 읽기, 기기 테마를 고려한다. 웹 DOM이나 웹 UI 패키지에 의존하지 않는다.
- 앱 디렉터리에서 `npm run dev`로 시작한다. `npm run check:types`, `npm run lint`, `npm run check:format`, `npm test -- --coverage --runInBand`, `npm run doctor`, `npm run build`로 검증한다. 잠금 파일이 있는 프로젝트 루트에서 `npm audit`을 실행한다.
- 경로 테스트는 `tests/`에 둔다. iOS·Android 번들 검사와 실제 기기 검증은 구분해 보고한다.
- 사용자의 기존 변경을 보존하고 명시적인 요청이 있을 때만 커밋·푸시한다. 앱 번들에 비밀값을 넣거나 입력값을 로그에 기록하지 않는다.

<!-- kit-only:start -->

모노레포에서는 저장소 루트의 [공통 지침](../../AGENTS.md)과 [모바일 규칙](../../.agents/rules/architecture/mobile.md)을 따른다. 의존성은 루트에서만 설치한다. 파일을 추가하거나 옮기면 `packages/cli/scripts/assembleTemplate.mjs`의 모바일 허용 목록과 독립 생성물도 확인한다.

<!-- kit-only:end -->
