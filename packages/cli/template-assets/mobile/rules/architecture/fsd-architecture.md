# 모바일 앱의 FSD 구조

`src/` 아래에서 `app → views → widgets → features → entities → shared` 순서로 하위 레이어만 참조한다. Expo Router가 읽는 `app/`에는 경로, 레이아웃, 오류 복구와 화면 연결만 둔다. 테스트 파일은 라우트 디렉터리 밖에 둔다.

한 화면은 `views`, 여러 기능을 묶는 블록은 `widgets`, 사용자 행동은 `features`, 도메인 모델은 `entities`, 도메인에 독립적인 도구는 `shared`에 둔다. 슬라이스는 소문자와 하이픈으로 이름 짓고 필요한 세그먼트만 만든다.

슬라이스 내부에서는 상대 경로를 쓰고, 외부에서는 `tsconfig.json`의 별칭과 슬라이스 루트 `index.ts`만 사용한다. 같은 레이어의 다른 슬라이스는 직접 참조하지 않는다. `vendor/` 패키지는 각 `package.json`의 `exports`에 공개된 경로로만 사용한다. `boundaries/*`와 `workspace/*` 오류는 코드 배치를 고쳐 해결한다.

파일을 추가할 때는 [코딩 규칙](../code-style/code-conventions.md)과 [테스트 안내](../testing/unit-testing.md)도 확인한다.
