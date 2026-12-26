def ios_identifier
  UI.user_error!('iOS 작업에는 macOS와 Xcode가 필요합니다.') unless RUBY_PLATFORM.include?('darwin')
  ios = expo_settings('ios')
  if ios['bundleIdentifier'].to_s.empty? || !ios['buildNumber'].to_s.match?(/\A[1-9]\d*\z/)
    UI.user_error!('app.json에서 iOS 식별자와 빌드 번호를 확인하세요.')
  end
  ios['bundleIdentifier']
end

def ios_upload(options)
  identifier = ios_identifier
  ipa = artifact_path(options[:ipa], 'ios', 'ipa')
  key = app_store_connect_api_key(
    key_id: required_env('ASC_KEY_ID', /\A[A-Z0-9]{10}\z/),
    issuer_id: required_env('ASC_ISSUER_ID', /\A[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}\z/i),
    key_filepath: credential_path('ASC_KEY_PATH')
  )
  { api_key: key, app_identifier: identifier, ipa: ipa }
end

platform :ios do
  desc '서명한 IPA를 로컬에 생성합니다.'
  lane :build do
    ios_identifier
    team = required_env('APPLE_TEAM_ID', /\A[A-Z0-9]{10}\z/)
    prepare_native('ios')
    workspaces = Dir.children(app_path('ios')).select { |name| name.end_with?('.xcworkspace') }
    UI.user_error!('ios 아래에 워크스페이스 하나가 필요합니다.') unless workspaces.length == 1
    directory = output_directory('ios')
    build_app(
      workspace: app_path('ios', workspaces.first),
      scheme: File.basename(workspaces.first, '.xcworkspace'),
      configuration: 'Release',
      xcargs: "DEVELOPMENT_TEAM=#{team}",
      export_team_id: team,
      export_method: 'app-store-connect',
      export_options: { destination: 'export', signingStyle: 'automatic', manageAppVersionAndBuildNumber: false },
      skip_profile_detection: true,
      archive_path: File.join(directory, 'App.xcarchive'),
      output_directory: directory,
      output_name: 'app.ipa'
    )
    report_artifact(directory, 'ios', 'ipa')
  end

  desc '지정한 IPA를 TestFlight에 업로드합니다.'
  lane :beta do |options|
    upload_to_testflight(
      **ios_upload(options),
      skip_submission: true, skip_waiting_for_build_processing: true,
      distribute_external: false, submit_beta_review: false
    )
  end

  desc '심사 제출 없이 지정한 IPA만 App Store Connect에 업로드합니다.'
  lane :release do |options|
    upload_to_app_store(
      **ios_upload(options),
      skip_app_version_update: true, skip_metadata: true, skip_screenshots: true,
      precheck_include_in_app_purchases: false, reject_if_possible: false,
      submit_for_review: false, automatic_release: false
    )
  end
end
