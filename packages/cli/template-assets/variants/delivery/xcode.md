## Xcode로 iOS 빌드하기

macOS에서 [Xcode](https://developer.apple.com/xcode/)와 [CocoaPods](https://guides.cocoapods.org/using/getting-started.html)를 설치하고 Xcode 설정에서 명령줄 도구와 개발자 계정을 선택하세요. Apple Developer Program의 팀과 App Store Connect의 앱을 준비합니다.

1. `app.json`에서 `expo.ios.bundleIdentifier`를 등록한 앱과 맞추고 새 빌드마다 `expo.ios.buildNumber`를 더 큰 정수 문자열로 바꾸세요.
2. `npm run ios:prebuild`로 네이티브 파일을 생성합니다. `npm run ios:xcode`는 같은 준비를 마친 뒤 워크스페이스를 엽니다. Signing & Capabilities에서 팀과 자동 서명을 선택하고 필요한 인증서와 프로비저닝 프로파일을 설치하세요.
3. 셸에 팀 ID를 `APPLE_TEAM_ID`로 설정한 뒤 `npm run ios:build`를 실행하세요. 기존 `ios/`를 유지하며 Expo 설정을 반영하고 Release 아카이브와 서명한 IPA를 매번 새 `build/xcode-*/`에 만듭니다. 네이티브 파일을 직접 수정했다면 실행 전에 별도로 보관하세요.

### App Store Connect에 업로드하기

팀 API 키 ID와 발급자 ID를 각각 `ASC_KEY_ID`, `ASC_ISSUER_ID`로 지정하세요. `ASC_KEY_PATH`에는 프로젝트 밖에 보관한 `AuthKey_<키 ID>.p8`의 절대 경로를 설정합니다. 비밀값은 셸 또는 CI 비밀 저장소에만 두세요.

빌드가 출력한 IPA 경로를 확인한 뒤 `npm run ios:upload -- "<IPA 경로>"`를 실행하면 해당 파일만 [App Store Connect로 전송](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/)합니다. 심사 제출과 공개는 App Store Connect에서 직접 진행하세요.
