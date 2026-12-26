import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { applyDelivery } from './delivery.mjs';
import { applyFastlane } from './fastlane.mjs';

const platforms = ['ios', 'android'];

function project(
  selected = platforms,
  delivery = ['fastlane'],
  template = 'mobile'
) {
  const manifest = { scripts: { build: 'expo export' } };
  const files = new Map([
    ['.gitignore', Buffer.from('.env\n\nbuild/\n')],
    ['README.md', Buffer.from('# 앱\n')],
  ]);
  applyFastlane({
    files,
    manifest,
    template,
    options: { platforms: selected, delivery },
    asset: path =>
      readFileSync(
        join(import.meta.dirname, '../../template-assets/variants', path)
      ),
  });
  return { files, scripts: manifest.scripts };
}

test.each([
  ['next', ['fastlane']],
  ['mobile', ['eas', 'xcode', 'gradle']],
])('Fastlane을 적용하지 않은 %s 앱은 그대로 둔다', (template, delivery) => {
  const { files, scripts } = project(platforms, delivery, template);
  expect(files.size).toBe(2);
  expect(scripts).toEqual({ build: 'expo export' });
});

test.each([['ios'], ['android'], platforms])(
  '선택한 플랫폼별 Fastlane 파일과 명령만 추가한다 (%s %s)',
  (...selected) => {
    const { files, scripts } = project(selected);
    expect(files.get('fastlane/Appfile').toString()).toContain('../app.json');
    const fastfile = files.get('fastlane/Fastfile').toString();
    const env = files.get('fastlane/.env.example').toString();
    const version = files
      .get('Gemfile')
      .toString()
      .match(/"fastlane", "([\d.]+)"/)[1];
    expect(files.get('Gemfile.lock').toString()).toContain(
      `fastlane (= ${version})`
    );
    expect(files.get('.gitignore').toString()).toContain(
      '/fastlane/.env*\n!/fastlane/.env.example'
    );
    expect(
      env
        .trim()
        .split(/\n+/)
        .every(line => /^[A-Z_]+=$/.test(line))
    ).toBe(true);
    expect(scripts.build).toBe('expo export');
    expect(files.has('scripts/check-native.mjs')).toBe(true);
    expect(files.has('scripts/release.gradle')).toBe(
      selected.includes('android')
    );
    expect(fastfile).toContain("'--no-clean'");
    expect(fastfile).not.toContain("'--clean'");
    for (const platform of platforms) {
      const included = selected.includes(platform);
      expect(fastfile.includes(`platform :${platform} do`)).toBe(included);
      expect(
        env.includes(
          platform === 'ios' ? 'ASC_KEY_PATH=' : 'GOOGLE_PLAY_JSON_KEY_PATH='
        )
      ).toBe(included);
      for (const action of ['build', 'beta', 'release']) {
        const key = `fastlane:${platform}:${action}`;
        expect(scripts[key]).toBe(
          included ? `bundle exec fastlane ${platform} ${action}` : undefined
        );
        expect(
          files.get('README.md').toString().includes(`npm run ${key}`)
        ).toBe(included);
      }
    }
  }
);

test('로컬 빌드 명령과 함께 선택하면 공통 스크립트를 한 번만 추가한다', () => {
  const { files, scripts } = project(platforms, []);
  const context = {
    template: 'mobile',
    files,
    manifest: { scripts },
    options: { platforms, delivery: ['xcode', 'gradle', 'fastlane'] },
    asset: path =>
      readFileSync(
        join(import.meta.dirname, '../../template-assets/variants', path)
      ),
  };
  applyDelivery(context);
  const scriptsBefore = [
    'scripts/check-native.mjs',
    'scripts/release.gradle',
  ].map(path => files.get(path));
  applyFastlane(context);
  expect(scripts['android:build']).toBeDefined();
  expect(scripts['fastlane:android:build']).toBeDefined();
  expect(files.get('scripts/check-native.mjs')).toBe(scriptsBefore[0]);
  expect(files.get('scripts/release.gradle')).toBe(scriptsBefore[1]);
});

const runRuby =
  spawnSync('ruby', ['--version']).status === 0 ? test : test.skip;

runRuby('가짜 도구로 서명 준비, 산출물 검증과 초안 업로드를 분리한다', () => {
  const temp = mkdtempSync(join(realpathSync(tmpdir()), 'fastlane test-'));
  try {
    const { files } = project();
    const cwd = join(temp, 'app');
    for (const [name, data] of files) {
      const path = join(cwd, name);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, data);
    }
    writeFileSync(
      join(cwd, 'app.json'),
      JSON.stringify({
        expo: {
          platforms,
          ios: { bundleIdentifier: 'test.app', buildNumber: '1' },
          android: { package: 'test.app', versionCode: 1 },
        },
      })
    );
    const result = spawnSync('ruby', ['-e', rubyFixture], {
      cwd,
      encoding: 'utf8',
      env: { HOME: temp, LANG: 'en_US.UTF-8' },
    });
    expect(result.stderr).not.toContain('mock-password');
    expect(result.status).toBe(0);
    expect(result.stdout.trim().split('\n')).toEqual([
      'ios:beta',
      'ios:release',
      'android:internal',
      'android:production',
    ]);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

const rubyFixture = `
module UI
  def self.user_error!(message); raise message; end
  def self.success(message); $artifact = message.split(':', 2).last; end
end

def platform(name); $platform = name; yield; end
def desc(_text); end
def lane(name, &block); $lanes[[$platform, name]] = block; end
def expect_error(name)
  yield
  raise 'unexpected success'
rescue RuntimeError => error
  raise unless error.message.include?(name)
end

def build_app(options)
  raise unless options[:export_options][:destination] == 'export'
  File.write(File.join(options[:output_directory], 'app.ipa'), 'fixture')
end
def app_store_connect_api_key(options); {}; end
def upload_to_testflight(options)
  raise unless options[:skip_submission] && !options[:submit_beta_review] && !options[:distribute_external]
  puts 'ios:beta'
end
def upload_to_app_store(options)
  raise if options[:submit_for_review] || options[:automatic_release]
  puts 'ios:release'
end
def upload_to_play_store(options)
  raise unless options[:release_status] == 'draft'
  puts "android:#{options[:track]}"
end

$lanes = {}
load File.expand_path('fastlane/Fastfile')
Object.send(:remove_const, :RUBY_PLATFORM)
RUBY_PLATFORM = 'test-darwin'
def Bundler.with_unbundled_env; yield; end
def Kernel.system(*args, **opts)
  raise if args.join(' ').include?('mock-password')
  if args.include?('--no-clean')
    FileUtils.mkdir_p(File.join(opts[:chdir], 'ios/Example.xcworkspace'))
  elsif args.include?(':app:bundleRelease') && args.include?('../scripts/release.gradle')
    path = File.join(opts[:chdir], 'app/build/outputs/bundle/release/app-release.aab')
    FileUtils.mkdir_p(File.dirname(path))
    File.write(path, 'fixture')
  else
    raise 'unexpected command'
  end
  true
end
expect_error('APPLE_TEAM_ID') { $lanes[[:ios, :build]].call }
expect_error('ANDROID_KEYSTORE_PATH') { $lanes[[:android, :build]].call }
ENV['APPLE_TEAM_ID'] = 'T123456789'
ENV['ASC_KEY_ID'] = 'A123456789'
ENV['ASC_ISSUER_ID'] = '01234567-0123-4567-89ab-0123456789ab'
ENV['ANDROID_KEY_ALIAS'] = 'upload'
ENV['ANDROID_STORE_PASSWORD'] = ENV['ANDROID_KEY_PASSWORD'] = 'mock-password'
%w[ANDROID_KEYSTORE_PATH GOOGLE_PLAY_JSON_KEY_PATH ASC_KEY_PATH].each do |name|
  ENV[name] = File.expand_path("../#{name}")
  File.write(ENV[name], 'fixture')
end
[:ios, :android].each do |platform|
  key = platform == :ios ? :ipa : :aab
  $lanes[[platform, :build]].call
  expect_error(key.to_s) { $lanes[[platform, :beta]].call(key => '../other') }
  [:beta, :release].each { |lane| $lanes[[platform, lane]].call(key => $artifact) }
end
`;
