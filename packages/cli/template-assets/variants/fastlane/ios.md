### iOS

macOS에 Xcode와 CocoaPods를 설치하세요. Xcode에서 자동 서명에 필요한 인증서와 프로비저닝 프로파일을 준비하고 `APPLE_TEAM_ID`를 설정하세요. `app.json`의 `expo.ios.bundleIdentifier`가 등록한 앱과 일치하는지 확인하고 새 빌드마다 `expo.ios.buildNumber`를 더 큰 정수 문자열로 올리세요.

1. `npm run fastlane:ios:build`를 실행해 서명된 IPA를 만드세요.
2. 업로드할 때는 [App Store Connect 팀 API 키](https://docs.fastlane.tools/app-store-connect-api/)의 `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_PATH`(.p8)를 설정하세요.
3. 빌드가 출력한 `ipa:build/...`를 복사해 아래 명령 중 하나에 전달하세요.

- `npm run fastlane:ios:beta -- ipa:<IPA 경로>`는 TestFlight에 업로드합니다. 외부 테스터 배포와 베타 심사 요청은 직접 진행하세요.
- `npm run fastlane:ios:release -- ipa:<IPA 경로>`는 App Store Connect에 바이너리만 올립니다. 앱 정보 수정, 심사 제출과 공개는 직접 진행하세요. API 키로 검사할 수 없는 앱 내 구입 항목도 직접 확인하세요.
