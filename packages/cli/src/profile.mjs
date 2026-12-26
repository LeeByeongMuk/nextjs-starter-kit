import { updateLock } from './lock.mjs';
import { applyA2ui } from './variants/a2ui.mjs';
import { applyControls } from './variants/controls.mjs';
import { applyDelivery } from './variants/delivery.mjs';
import { applyExtended } from './variants/extended.mjs';
import { applyFastlane } from './variants/fastlane.mjs';
import { applyNative } from './variants/native.mjs';
import { addModules, applyStyles } from './variants/styles.mjs';
import { applyWebUi } from './variants/webui.mjs';

const json = value => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);

function configureMobile({ options, files, manifest }) {
  const { displayName, platforms, bundleId, androidPackage, scheme } = options;
  if (
    !displayName &&
    !scheme &&
    !bundleId &&
    !androidPackage &&
    platforms.length === 2
  )
    return;
  const app = JSON.parse(files.get('app.json'));
  const { expo } = app;
  if (displayName) expo.name = displayName;
  if (scheme) expo.scheme = scheme;
  expo.platforms = platforms;
  if (bundleId)
    Object.assign(expo.ios, { bundleIdentifier: bundleId, buildNumber: '1' });
  if (androidPackage)
    Object.assign(expo.android, { package: androidPackage, versionCode: 1 });
  if (platforms.length === 1) {
    const platform = platforms[0];
    delete expo[platform === 'ios' ? 'android' : 'ios'];
    manifest.scripts.build = `expo export --platform ${platform} --output-dir build/${platform} --max-workers 2`;
    const label = platform === 'ios' ? 'iOS' : 'Android';
    for (const path of ['README.md', '.agents/rules/architecture/mobile.md']) {
      if (!files.has(path)) continue;
      const text = files
        .get(path)
        .toString()
        .replaceAll('iOS와 Android용', label + '용')
        .replaceAll('iOS·Android용', label + '용')
        .replaceAll(
          '각각 `build/ios/`, `build/android/`에',
          '`build/' + platform + '/`에'
        );
      files.set(path, Buffer.from(text));
    }
  }
  // Expo 설정의 문자열 배열은 Prettier도 한 줄로 유지한다.
  const config = json(app)
    .toString()
    .replace(
      /"(platforms|plugins)": \[\n(?: +".*",?\n)+ +\]/g,
      (_, key) =>
        `"${key}": [${expo[key].map(value => JSON.stringify(value)).join(', ')}]`
    );
  files.set('app.json', Buffer.from(config));
}

export function applyProfile(project, files, manifest, snapshot) {
  const { template, options } = project;
  function asset(path) {
    if (!Object.hasOwn(snapshot.assets ?? {}, path))
      throw new Error(`설정 파일을 찾을 수 없습니다: ${path}`);
    return Buffer.from(snapshot.assets[path], 'base64');
  }
  const context = { template, options, files, manifest, asset };
  if (template === 'mobile') {
    configureMobile(context);
    applyDelivery(context);
    applyFastlane(context);
    applyNative(context);
  } else {
    applyStyles(context);
    applyWebUi(context);
    applyExtended(context);
    applyA2ui({ ...context, addModules });
    applyControls(context);
  }
  if (options.bundler === 'webpack') {
    manifest.scripts.dev = 'next dev --webpack';
    manifest.scripts.build = 'next build --webpack';
    files.set(
      'README.md',
      Buffer.from(
        files.get('README.md').toString().trimEnd() +
          '\n\n개발 서버와 프로덕션 빌드에 Webpack을 사용합니다.\n'
      )
    );
  }
  files.set('package.json', json(manifest));
  updateLock(context, snapshot.registry);
}
