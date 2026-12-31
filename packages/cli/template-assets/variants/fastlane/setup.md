## Fastlane으로 빌드하고 업로드하기

[Ruby와 Bundler](https://docs.fastlane.tools/getting-started/ios/setup/)를 준비하세요. Ruby 3.4 이상과 `Gemfile.lock`에 지정한 Bundler를 권장합니다. 앱 루트에서 아래 명령을 실행해 Fastlane을 설치하고 지원 명령을 확인하세요.

```sh
bundle install
bundle exec fastlane lanes
```

`fastlane/Appfile`은 앱 식별자를 `app.json`에서 읽습니다. 실제 앱과 스토어의 등록 값을 대조하세요. `fastlane/.env.example`의 변수 이름을 참고해 필요한 항목만 셸 또는 CI 비밀 저장소에 설정하세요. 키 파일은 프로젝트 밖에 두고 절대 경로로 지정하세요. 비밀값을 앱 설정이나 `EXPO_PUBLIC_*` 변수에 넣지 마세요.

`build`는 기존 네이티브 폴더를 유지하면서 Expo 설정을 적용한 뒤 서명한 파일을 `build/fastlane-*/`에 생성합니다. 직접 수정한 네이티브 파일은 실행 전에 별도로 보관하세요. `beta`와 `release`는 빌드가 출력한 경로를 사용해 파일을 전송합니다. 같은 빌드를 두 번 올리지 마세요. 이미 올린 빌드의 배포 대상은 스토어 콘솔에서 변경하세요.
