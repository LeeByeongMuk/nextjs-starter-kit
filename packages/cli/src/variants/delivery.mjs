function easSettings(platforms, modes) {
  const build = {};
  const submit = {};
  if (platforms.includes('ios')) submit.ios = {};
  if (platforms.includes('android'))
    submit.android = { track: 'internal', releaseStatus: 'draft' };
  for (const mode of modes) {
    const profile = { distribution: 'store', autoIncrement: true };
    if (submit.ios) profile.ios = { simulator: false };
    if (submit.android) profile.android = { buildType: 'app-bundle' };
    build[mode] = profile;
  }
  return {
    cli: { appVersionSource: 'remote' },
    build,
    submit: { production: submit },
  };
}

function addEasCommands(scripts, platforms, modes) {
  const commands = [];
  for (const platform of platforms) {
    for (const mode of modes) {
      const script = `eas:${platform}:${mode}`;
      scripts[script] = `node scripts/eas.mjs ${platform} ${mode}`;
      commands.push(`npm run ${script}`);
    }
    scripts[`eas:submit:${platform}`] =
      `node scripts/eas.mjs ${platform} submit`;
  }
  return commands;
}

/** 선택한 네이티브 빌드와 EAS 명령만 독립 앱에 추가한다. */
export function applyDelivery({ template, options, files, manifest, asset }) {
  if (template !== 'mobile') return;
  const { platforms, delivery = [], eas = [] } = options;
  const xcode = platforms.includes('ios') && delivery.includes('xcode');
  const gradle = platforms.includes('android') && delivery.includes('gradle');
  const expo = delivery.includes('eas') && eas.length > 0;
  if (!xcode && !gradle && !expo) return;

  const { scripts } = manifest;
  const add = path => files.set(`scripts/${path}`, asset(`delivery/${path}`));
  const docs = [files.get('README.md').toString().trimEnd()];
  const guide = name =>
    docs.push(asset(`delivery/${name}.md`).toString().trim());
  const ignores = files.get('.gitignore').toString().trimEnd().split('\n');
  const ignore = (...patterns) => {
    for (const value of patterns)
      if (!ignores.includes(value)) ignores.push(value);
  };
  add('delivery.mjs');
  if (xcode || gradle) add('check-native.mjs');
  ignore('build/');
  if (xcode) {
    add('xcode.mjs');
    add('ExportOptions.plist');
    for (const action of ['prebuild', 'xcode', 'build', 'upload'])
      scripts[`ios:${action}`] = `node scripts/xcode.mjs ${action}`;
    ignore(
      '/ios/',
      '*.p8',
      '*.p12',
      '*.mobileprovision',
      '*.ipa',
      '*.xcarchive/'
    );
    guide('xcode');
  }
  if (gradle) {
    add('android.mjs');
    add('release.gradle');
    scripts['android:prebuild'] = 'node scripts/android.mjs prebuild';
    scripts['android:build'] = 'node scripts/android.mjs build';
    ignore('/android/', '*.jks', '*.keystore', 'keystore.properties', '*.aab');
    guide('android');
  }
  if (expo) {
    add('eas.mjs');
    const settings = easSettings(platforms, eas);
    files.set(
      'eas.json',
      Buffer.from(`${JSON.stringify(settings, null, 2)}\n`)
    );
    const commands = addEasCommands(scripts, platforms, eas);
    ignore('credentials.json', 'credentials/', 'service-account*.json');
    if (platforms.includes('ios'))
      ignore('*.p8', '*.p12', '*.mobileprovision', '*.ipa');
    if (platforms.includes('android')) ignore('*.jks', '*.keystore', '*.aab');
    guide('eas');
    docs.push(`\`\`\`sh\n${commands.join('\n')}\n\`\`\``);
    for (const mode of eas) guide(`eas-${mode}`);
    for (const platform of platforms) guide(`eas-${platform}`);
  }
  files.set('README.md', Buffer.from(`${docs.join('\n\n')}\n`));
  files.set('.gitignore', Buffer.from(`${ignores.join('\n')}\n`));
}
