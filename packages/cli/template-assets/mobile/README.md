# 첫 화면 미리보기

Expo Router와 React Native로 만든 모바일 앱입니다. 로그인이나 API 서버 없이 서비스 이름과 소개를 편집하고 첫 화면을 미리 볼 수 있습니다.

## 시작하기

기본 환경은 Node.js 26.13.1과 npm 11.20.0입니다. Node.js 24.7.0 이상인 24.x와 26.x를 지원하며 두 버전 모두 npm 11.20.x를 사용합니다.

다른 지원 버전을 사용할 때는 `npm --version`을 확인하세요. 11.20.x가 아니면 선택한 Node 환경에서 `npm install --global npm@11.20.0`을 실행한 뒤 `npm ci`로 설치하세요.

```sh
nvm install
nvm use
npm ci
npm run dev
```

터미널 안내에 따라 설치된 Expo SDK와 호환되는 기기나 시뮬레이터에서 앱을 여세요. 같은 네트워크의 기기로 연결할 때는 터미널에 표시된 QR 코드를 사용합니다.

1. **서비스 이름**에 한글 이름을 입력하고 **첫 화면 미리보기**를 누르세요. 소개는 선택 사항입니다.
2. **다시 편집**을 누르면 입력값이 유지됩니다. **미리보기에 소개 표시**를 해제하고 첫 화면에서 이름만 표시되는지 확인하세요.
3. **초기화**를 취소하면 입력값과 표시 설정이 남습니다. 다시 초기화를 누르고 **초기화하기**를 선택하면 기본값으로 돌아갑니다.

입력한 내용은 앱이 실행되는 동안에만 유지됩니다. 앱 표시 이름과 Expo 프로젝트 식별자(`slug`)는 `app.json`에서 변경하세요. 독립 앱을 배포하기 전에는 같은 파일의 URL 스킴(`scheme`)도 프로젝트에 맞게 지정하세요.

## 코드 위치

| 변경할 내용               | 위치                            |
| ------------------------- | ------------------------------- |
| 화면 경로와 공통 레이아웃 | `src/app/`                      |
| 화면 구성                 | `src/views/`                    |
| 소개와 표시 설정          | `src/features/project-preview/` |
| 이름 검증과 기본값        | `vendor/core/src/`              |
| 기기 테마별 색상          | `vendor/tokens/src/`            |
| 공통 네이티브 UI          | `vendor/ui-native/src/`         |

`vendor/` 패키지도 이 프로젝트의 소스입니다. 앱에서는 `@frontend-kit/core`, `@frontend-kit/tokens`, `@frontend-kit/ui-native`의 공개 API를 사용하세요. 자세한 개발 규칙은 [에이전트 지침](AGENTS.md)과 [모바일 규칙](.agents/rules/architecture/mobile.md)에 있습니다.

## 검사와 번들 생성

```sh
npm audit
npm run check:types
npm run lint
npm run check:format
npm test -- --coverage --runInBand
npm run doctor
npm run build
```

`npm run doctor`는 Expo 설정과 의존성 호환성을 검사합니다. `npm run build`는 iOS와 Android용 JavaScript 번들과 에셋을 각각 `build/ios/`, `build/android/`에 내보냅니다. 키보드, 화면 읽기와 뒤로 가기 동작은 [테스트 안내](.agents/rules/testing/unit-testing.md)를 따라 기기에서도 확인하세요.
