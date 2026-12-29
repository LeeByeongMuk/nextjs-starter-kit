### Android

JDK와 Android SDK·NDK를 설치하고 `JAVA_HOME`과 `ANDROID_HOME`을 설정하세요. `app.json`의 `expo.android.package`가 등록한 앱과 일치하는지 확인하고 새 빌드마다 `expo.android.versionCode`를 더 큰 양의 정수로 올리세요.

1. [릴리스용 업로드 키](https://developer.android.com/studio/publish/app-signing)를 준비하세요. 키 저장소 경로와 비밀번호를 `ANDROID_KEYSTORE_PATH`, `ANDROID_STORE_PASSWORD`로, 키 별칭과 비밀번호를 `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`로 설정합니다.
2. `npm run fastlane:android:build`로 서명된 AAB를 만드세요.
3. Play Console에서 [서비스 계정](https://docs.fastlane.tools/actions/upload_to_play_store/)에 권한을 부여하고 JSON 파일 경로를 `GOOGLE_PLAY_JSON_KEY_PATH`로 지정하세요. 새 앱의 첫 빌드는 Play Console에서 직접 업로드하세요.
4. 진행 중인 심사와 기존 초안을 확인한 뒤 빌드가 출력한 `aab:build/...`를 아래 명령 중 하나에 전달하세요.

- `npm run fastlane:android:beta -- aab:<AAB 경로>`는 내부 테스트 트랙의 초안을 만듭니다.
- `npm run fastlane:android:release -- aab:<AAB 경로>`는 프로덕션 트랙의 초안을 만듭니다. 심사와 공개는 Play Console에서 직접 진행하세요.
