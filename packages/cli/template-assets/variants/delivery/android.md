## Gradle로 Android 빌드하기

[Android Studio와 SDK·NDK, JDK](https://docs.expo.dev/workflow/android-studio-emulator/)를 설치하고 `JAVA_HOME`과 `ANDROID_HOME`을 설정하세요. `app.json`에서 `expo.android.package`를 Play Console의 앱과 맞추고 새 빌드마다 `expo.android.versionCode`를 더 큰 양의 정수로 올리세요.

`npm run android:prebuild`로 기존 `android/`를 유지하며 네이티브 파일에 Expo 설정을 적용합니다. 직접 수정한 파일은 실행 전에 별도로 보관하세요. 릴리스에는 [업로드 키](https://developer.android.com/studio/publish/app-signing)가 필요합니다. 아래 환경 변수는 셸 또는 CI 비밀 저장소에만 설정하세요.

| 환경 변수                | 값                                     |
| ------------------------ | -------------------------------------- |
| `ANDROID_KEYSTORE_PATH`  | 프로젝트 밖에 둔 키 저장소의 절대 경로 |
| `ANDROID_STORE_PASSWORD` | 키 저장소 비밀번호                     |
| `ANDROID_KEY_ALIAS`      | 업로드 키 별칭                         |
| `ANDROID_KEY_PASSWORD`   | 업로드 키 비밀번호                     |

`npm run android:build`는 네이티브 파일을 갱신하고 Gradle의 `:app:bundleRelease`를 실행합니다. 이 명령에서만 `scripts/release.gradle`이 업로드 키를 적용합니다. 서명된 `android/app/build/outputs/bundle/release/app-release.aab`를 확인한 후 Play Console에서 업로드하세요.
