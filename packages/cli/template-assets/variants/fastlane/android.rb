def android_identifier
  android = expo_settings('android')
  code = android['versionCode']
  if android['package'].to_s.empty? || !code.is_a?(Integer) || !code.between?(1, 2_100_000_000)
    UI.user_error!('app.json에서 Android 식별자와 버전 코드를 확인하세요.')
  end
  android['package']
end

def android_upload(options, track)
  upload_to_play_store(
    package_name: android_identifier,
    aab: artifact_path(options[:aab], 'android', 'aab'),
    json_key: credential_path('GOOGLE_PLAY_JSON_KEY_PATH'),
    track: track, release_status: 'draft',
    skip_upload_apk: true, skip_upload_metadata: true, skip_upload_changelogs: true,
    skip_upload_images: true, skip_upload_screenshots: true
  )
end

platform :android do
  desc '업로드 키로 서명한 AAB를 로컬에 생성합니다.'
  lane :build do
    android_identifier
    store = credential_path('ANDROID_KEYSTORE_PATH')
    key = required_env('ANDROID_KEY_ALIAS')
    if File.basename(store).downcase == 'debug.keystore' || key.downcase == 'androiddebugkey'
      UI.user_error!('릴리스용 업로드 키를 지정하세요.')
    end
    required_env('ANDROID_STORE_PASSWORD')
    required_env('ANDROID_KEY_PASSWORD')
    prepare_native('android')
    bundle = app_path('android/app/build/outputs/bundle/release/app-release.aab')
    UI.user_error!('AAB 경로를 확인하세요.') if File.symlink?(bundle)
    previous = File.mtime(bundle) if File.exist?(bundle)
    command = Gem.win_platform? ? ['cmd.exe', '/d', '/s', '/c', 'gradlew.bat'] : ['./gradlew']
    ok = Kernel.system(*command, ':app:bundleRelease', '--init-script', '../scripts/release.gradle',
                       '--no-configuration-cache', '--no-daemon', '--rerun-tasks', chdir: app_path('android'))
    UI.user_error!('Gradle 빌드에 실패했습니다.') unless ok
    unless File.file?(bundle) && File.size?(bundle) && File.realpath(bundle) == bundle &&
           File.mtime(bundle) != previous
      UI.user_error!('새로운 AAB가 생성되지 않았습니다.')
    end
    directory = output_directory('android')
    FileUtils.cp(bundle, File.join(directory, 'app.aab'))
    report_artifact(directory, 'android', 'aab')
  end

  desc '지정한 AAB를 Google Play 내부 테스트 초안으로 업로드합니다.'
  lane :beta do |options|
    android_upload(options, 'internal')
  end

  desc '지정한 AAB를 Google Play 프로덕션 초안으로 업로드합니다.'
  lane :release do |options|
    android_upload(options, 'production')
  end
end
