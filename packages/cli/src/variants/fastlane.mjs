/** 선택한 플랫폼의 Fastlane 빌드와 업로드만 조립한다. */
export function applyFastlane({ template, options, files, manifest, asset }) {
  if (template !== 'mobile' || !options.delivery?.includes('fastlane')) return;

  const read = name => asset(`fastlane/${name}`);
  const text = name => read(name).toString().trim();
  const fastfile = [text('Fastfile')];
  const docs = [files.get('README.md').toString().trimEnd(), text('setup.md')];
  const env = [];
  const ignore = files.get('.gitignore').toString().trimEnd().split('\n');
  const append = (...patterns) => {
    for (const pattern of patterns)
      if (!ignore.includes(pattern)) ignore.push(pattern);
  };
  append(
    '/.bundle/',
    '/vendor/bundle/',
    '/fastlane/.env*',
    '!/fastlane/.env.example',
    '/fastlane/report.xml',
    '/fastlane/README.md',
    '/fastlane/test_output/',
    '/fastlane/Preview.html',
    'build/'
  );
  files.set('Gemfile', read('Gemfile'));
  files.set('Gemfile.lock', read('Gemfile.lock'));
  const addScript = name => {
    const path = `scripts/${name}`;
    if (!files.has(path)) files.set(path, asset(`delivery/${name}`));
  };
  addScript('check-native.mjs');

  for (const platform of options.platforms) {
    fastfile.push(text(`${platform}.rb`));
    docs.push(text(`${platform}.md`));
    env.push(text(`${platform}.env.example`));
    for (const action of ['build', 'beta', 'release'])
      manifest.scripts[`fastlane:${platform}:${action}`] =
        `bundle exec fastlane ${platform} ${action}`;
    if (platform === 'ios') {
      append(
        '/ios/',
        '*.p8',
        '*.p12',
        '*.mobileprovision',
        '*.ipa',
        '*.xcarchive/',
        '*.dSYM.zip'
      );
    } else {
      append(
        '/android/',
        '*.jks',
        '*.keystore',
        'keystore.properties',
        '*.aab',
        'service-account*.json'
      );
      addScript('release.gradle');
    }
  }
  const blocks = lines => Buffer.from(`${lines.join('\n\n')}\n`);
  files.set('fastlane/Appfile', read('Appfile'));
  files.set('fastlane/Fastfile', blocks(fastfile));
  files.set('fastlane/.env.example', blocks(env));
  files.set('README.md', blocks(docs));
  files.set('.gitignore', Buffer.from(`${ignore.join('\n')}\n`));
}
