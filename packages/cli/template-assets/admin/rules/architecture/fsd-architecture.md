# 관리자 앱의 FSD 구조

`src/` 아래에서 `app → views → widgets → features → entities → shared` 순서로 하위 레이어만 참조한다. 라우트와 앱 시작 코드는 `app`, 화면 조합은 `views`, 여러 기능을 조합한 블록은 `widgets`에 둔다. 회원 검색과 글 편집 같은 사용자 행동은 `features`, 도메인 모델과 공용 UI는 `entities`, 도메인에 의존하지 않는 코드는 `shared`에 둔다.

슬라이스는 소문자와 하이픈으로 이름 짓고 `ui`, `model`, `api`, `lib`, `config` 중 필요한 세그먼트만 만든다. 같은 레이어의 다른 슬라이스를 직접 참조하지 않는다. 슬라이스 내부는 상대 경로를 쓰고 외부에서는 `tsconfig.json`의 별칭과 슬라이스 루트 `index.ts`만 사용한다.

로컬 예제용 HTTP 요청 경계는 `src/app/api/`입니다. 서버는 회원·게시글의 공개 API에서 입력 스키마와 가상 데이터를 가져옵니다. 클라이언트는 `src/shared/api/`에 있는 도메인 공용 요청 함수와 각 도메인의 `api/`를 사용합니다. 브라우저 코드에서 서버 모듈을 가져오지 않습니다.

`vendor/`의 패키지는 `package.json`에 공개한 경로로만 참조한다. `boundaries/*`와 `workspace/*` 위반은 코드 배치를 고쳐 해결한다.
