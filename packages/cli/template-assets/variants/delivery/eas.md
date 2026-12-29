## Expo EAS로 빌드하기

[EAS CLI](https://docs.expo.dev/eas/cli/)를 `npm install --global eas-cli`로 설치하세요. `eas login`으로 인증하거나 CI의 비밀 저장소에 `EXPO_TOKEN`을 등록하세요. `eas init`으로 앱을 연결하고 `eas credentials`로 서명을 준비합니다. 앱 식별자를 스토어와 맞추고 인증 파일은 프로젝트 밖에 두세요. 서버로 전송할 파일은 `.gitignore`와 [업로드 규칙](https://docs.expo.dev/build-reference/easignore/)을 확인하세요.

`eas.json`은 [원격 빌드 번호](https://docs.expo.dev/build-reference/app-versions/)를 자동 증가시킵니다. 이미 배포한 앱이거나 다른 빌드 도구와 함께 쓴다면 `eas build:version:set`으로 마지막 스토어 번호를 맞추세요. 다른 도구로 돌아갈 때도 최신 번호를 확인하세요.

아래에서 필요한 빌드 명령 하나를 선택하세요. 스토어 제출은 별도 명령입니다.
