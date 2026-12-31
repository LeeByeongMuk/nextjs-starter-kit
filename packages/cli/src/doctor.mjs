import { lstatSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

import { environmentChecks, formatCheck } from './environment.mjs';
import { projectFile, readConfig } from './readConfig.mjs';
import { mcpScripts } from './variants/mcp.mjs';
import { noticeApiEntry, noticeFiles } from './variants/notices.mjs';
import {
  needsEffects,
  surfacePath,
  surfaces,
  usesA2ui,
} from './variants/surfaces.mjs';

const record = value =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string' && !!value.trim();

function stat(path) {
  try {
    return lstatSync(path, { throwIfNoEntry: false });
  } catch {
    return null;
  }
}

// 경로는 진단 항목에서만 지정하고 앱의 JSON에 담긴 경로는 따라가지 않는다.
function inspect(target, name, json = false) {
  const path = projectFile(target, name);
  if (!path) return;
  if (!json) return true;
  try {
    const { data } = readConfig(path, 16 * 1024 * 1024);
    if (record(data)) return data;
  } catch {
    return;
  }
}

function lockMatches(pkg, lock, name) {
  const root = lock?.packages?.[''];
  if (
    !pkg ||
    !record(root) ||
    !text(pkg.version) ||
    pkg.name !== name ||
    lock.version !== pkg.version ||
    lock.name !== name ||
    root.name !== name ||
    lock.lockfileVersion !== 3 ||
    root.version !== pkg.version
  )
    return false;
  return ['dependencies', 'devDependencies', 'optionalDependencies'].every(
    key => {
      if (pkg[key] === undefined) return root[key] === undefined;
      return (
        record(pkg[key]) &&
        record(root[key]) &&
        Object.keys(pkg[key]).length === Object.keys(root[key]).length &&
        Object.entries(pkg[key]).every(([id, version]) => {
          const entry = lock.packages['node_modules/' + id];
          if (!text(version) || version !== root[key][id] || !record(entry))
            return false;
          if (/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(version))
            return entry.version === version;
          if (!version.startsWith('file:')) return text(entry.version);
          return (
            entry.link === true &&
            entry.resolved === version.slice(5) &&
            record(lock.packages[entry.resolved])
          );
        })
      );
    }
  );
}

function web({ template, options }, { files, dependencies, scripts, vendors }) {
  const next = template === 'next';
  const { ui, style, a2ui, bundler } = options;
  vendors.push('core');
  files.push('src/styles/globals.css');
  dependencies.push('react-dom');
  scripts.push('tsc', 'prettier');
  if (next) {
    files.push('next.config.js', 'src/app/layout.tsx', 'src/app/page.tsx');
    dependencies.push('next');
    for (const action of ['dev', 'build']) {
      scripts.push([
        action,
        'next ' + action + (bundler === 'webpack' ? ' --webpack' : ''),
      ]);
    }
  } else {
    files.push(
      'vite.config.ts',
      'index.html',
      'src/app/main.tsx',
      'src/app/routes.tsx'
    );
    dependencies.push('vite', '@vitejs/plugin-react', 'react-router');
    scripts.push(
      ['dev', 'vite'],
      ['dev:api', 'vite --mode api'],
      ['build', 'tsc --incremental false && vite build'],
      ['build:api', 'tsc --incremental false && vite build --mode api']
    );
  }
  if (style === 'tailwind') {
    dependencies.push('tailwindcss', '@tailwindcss/postcss');
    files.push('postcss.config.js');
  } else {
    const ext = style === 'scss' ? 'scss' : 'css';
    files.push('src/app/' + (next ? 'layout' : 'routes') + '.module.' + ext);
    if (style === 'scss') dependencies.push('sass');
  }
  if (ui === 'none') {
    files.push(
      'src/shared/ui/controls/Input.tsx',
      'src/shared/ui/controls/Button.tsx'
    );
  } else {
    vendors.push('ui');
    files.push('vendor/ui/src/Input.tsx', 'vendor/ui/src/Button.tsx');
  }
  if (ui === 'shadcn') {
    files.push('components.json');
    dependencies.push('@radix-ui/react-dialog', '@radix-ui/react-slot');
  }
  if (ui === 'mui') {
    files.push('vendor/ui/src/MaterialProvider.tsx');
    dependencies.push('@mui/material', '@emotion/react', '@emotion/styled');
    if (next) dependencies.push('@mui/material-nextjs', '@emotion/cache');
  }
  if (ui === 'antd') {
    dependencies.push('antd', '@ant-design/cssinjs');
    if (next) dependencies.push('@ant-design/nextjs-registry');
  }
  if (ui === 'base') dependencies.push('@base-ui/react');
  if (a2ui) {
    files.push(
      'src/views/a2ui/index.ts',
      'src/views/a2ui/ui/catalog.tsx',
      'src/views/a2ui/ui/A2uiView.tsx',
      'src/views/a2ui/model/messages.ts'
    );
    if (next) files.push('src/app/a2ui/page.tsx');
  }
  if (usesA2ui(options)) dependencies.push('@a2ui/react', '@a2ui/web_core');
  if (needsEffects(template, options)) files.push('scripts/a2ui-zod.cjs');
}

function mobile({ options }, { files, dependencies, scripts, vendors }) {
  const { style, ui } = options;
  files.push('src/app/_layout.tsx', 'src/app/index.tsx');
  dependencies.push('expo', 'expo-router', 'react-native', 'expo-doctor');
  vendors.push('core');
  scripts.push(
    ['dev', 'expo start'],
    'build',
    'doctor',
    'check:types',
    'check:format'
  );
  if (style !== 'stylesheet') {
    files.push(
      'metro.config.js',
      'src/shared/ui/global.css',
      style + '-env.d.ts'
    );
    dependencies.push(style, 'tailwindcss');
    if (style === 'nativewind') {
      files.push('babel.config.js', 'tailwind.config.js');
      dependencies.push(
        'react-native-reanimated',
        'react-native-worklets',
        'babel-preset-expo'
      );
    }
  }
  if (ui === 'kit') vendors.push('ui-native');
  const controls =
    ui === 'kit' ? 'vendor/ui-native/src/' : 'src/shared/ui/controls/';
  files.push(controls + 'Input.tsx', controls + 'Button.tsx');
  if (ui === 'paper') dependencies.push('react-native-paper');
  if (ui === 'reusables') files.push(controls + 'LICENSE');

  deliveryRequirements(options, files, scripts);
}

function deliveryRequirements({ delivery, platforms, eas }, files, scripts) {
  const has = name => delivery.includes(name);
  if (has('xcode') || has('gradle') || has('eas'))
    files.push('scripts/delivery.mjs');
  if (has('xcode') || has('gradle') || has('fastlane'))
    files.push('scripts/check-native.mjs');
  if (has('xcode')) {
    files.push('scripts/xcode.mjs', 'scripts/ExportOptions.plist');
    for (const action of ['prebuild', 'xcode', 'build', 'upload'])
      scripts.push(['ios:' + action, 'node scripts/xcode.mjs ' + action]);
  }
  if (has('gradle') || (has('fastlane') && platforms.includes('android')))
    files.push('scripts/release.gradle');
  if (has('gradle')) {
    files.push('scripts/android.mjs');
    for (const action of ['prebuild', 'build'])
      scripts.push(['android:' + action, 'node scripts/android.mjs ' + action]);
  }
  if (has('fastlane')) {
    files.push(
      'Gemfile',
      'Gemfile.lock',
      'fastlane/Fastfile',
      'fastlane/Appfile'
    );
    for (const platform of platforms)
      for (const action of ['build', 'beta', 'release'])
        scripts.push([
          `fastlane:${platform}:${action}`,
          `bundle exec fastlane ${platform} ${action}`,
        ]);
  }
  if (has('eas')) {
    files.push('scripts/eas.mjs');
    for (const platform of platforms) {
      for (const mode of eas)
        scripts.push([
          `eas:${platform}:${mode}`,
          `node scripts/eas.mjs ${platform} ${mode}`,
        ]);
      scripts.push([
        `eas:submit:${platform}`,
        `node scripts/eas.mjs ${platform} submit`,
      ]);
    }
  }
}

function matchesExpo(
  expo,
  { platforms, displayName, scheme, bundleId, androidPackage }
) {
  return (
    text(expo?.name) &&
    text(expo.slug) &&
    text(expo.scheme) &&
    isDeepStrictEqual(expo.platforms, platforms) &&
    platforms.every(platform => record(expo[platform])) &&
    (!displayName || displayName === expo.name) &&
    (!scheme || scheme === expo.scheme) &&
    (!bundleId ||
      (expo.ios?.bundleIdentifier === bundleId &&
        text(expo.ios.buildNumber) &&
        /^[1-9]\d*$/.test(expo.ios.buildNumber))) &&
    (!androidPackage ||
      (expo.android?.package === androidPackage &&
        Number.isInteger(expo.android.versionCode) &&
        expo.android.versionCode > 0))
  );
}

function mobileSettings({ target, options }, pkg, check) {
  const { platforms } = options;
  const build = pkg?.scripts?.build;
  check(
    'expo.settings',
    'app.json · Expo 앱과 플랫폼',
    matchesExpo(inspect(target, 'app.json', true)?.expo, options)
  );
  check(
    'expo.platforms',
    'package.json · Expo 번들 대상',
    pkg?.main === 'expo-router/entry' &&
      text(build) &&
      isDeepStrictEqual(
        [...build.matchAll(/expo export --platform (\w+)/g)].map(
          match => match[1]
        ),
        platforms
      )
  );
  if (options.delivery.includes('eas')) {
    const eas = inspect(target, 'eas.json', true);
    check(
      'expo.eas',
      'eas.json · EAS 빌드와 제출',
      platforms.every(
        platform =>
          record(eas?.submit?.production?.[platform]) &&
          options.eas.every(mode => record(eas?.build?.[mode]?.[platform]))
      )
    );
  }
}

function noticeRequirements(project, files) {
  const { template, options } = project;
  const entry = noticeApiEntry(project);
  if (entry) files.push(entry);
  if (options.notices || options.live || template === 'admin')
    files.push('vendor/core/src/notices.ts');
  if (options.notices) {
    files.push(...noticeFiles[template]);
    if (template === 'next' && options.style !== 'tailwind')
      files.push(
        'src/views/notices/ui/Notices.module.' +
          (options.style === 'scss' ? 'scss' : 'css')
      );
  }
}

function surfaceRequirements(
  { template, options },
  { files, dependencies, scripts }
) {
  for (const [key, spec] of Object.entries(surfaces(template))) {
    if (!options[key]) continue;
    files.push(...spec.files.map(path => surfacePath(path, options)));
    dependencies.push(...(spec.packages ?? []), ...(spec.dev ?? []));
    if (template !== 'mobile' && options.style !== 'tailwind') {
      for (const path of spec.modules ?? [])
        files.push(surfacePath(path + '.module.css', options));
    }
  }
  if (template === 'admin') files.push('vendor/core/src/board.ts');
  if (options.mcp) {
    dependencies.push('playwright');
    scripts.push(...Object.entries(mcpScripts));
  }
}

function checkVendors({ target, template, options }, vendors, declared, check) {
  for (const vendor of vendors) {
    const id = '@frontend-kit/' + vendor;
    const path = 'vendor/' + vendor;
    const manifest = inspect(target, path + '/package.json', true);
    if (
      vendor === 'core' &&
      (options.notices || options.live || template === 'admin')
    )
      check(
        'core.notices',
        'vendor/core/package.json · @frontend-kit/core/notices 공개 경로',
        manifest?.exports?.['./notices'] === './src/notices.ts'
      );
    if (vendor === 'core' && (options.board || template === 'admin'))
      check(
        'core.board',
        'vendor/core/package.json · @frontend-kit/core/board 공개 경로',
        manifest?.exports?.['./board'] === './src/board.ts'
      );
    if (declared[id] !== 'file:' + path || manifest?.name !== id)
      check(
        'vendor.' + vendor,
        path + '/package.json · 로컬 패키지 연결을 확인하세요.',
        false
      );
  }
}

/** 앱 코드와 설치 스크립트를 실행하지 않고 생성 설정과 파일을 대조한다. */
export function doctor(project, tools) {
  const { target, template, name } = project;
  const checks = environmentChecks(project, tools);
  const check = (id, label, valid, items) =>
    checks.push({
      id,
      label,
      status: valid ? 'pass' : 'fail',
      ...(items?.length && { items }),
    });
  const info = (id, label) => checks.push({ id, label, status: 'info' });
  const pkg = inspect(target, 'package.json', true);
  const lock = inspect(target, 'package-lock.json', true);
  check('project.name', 'package.json · 프로젝트 이름', pkg?.name === name);
  check(
    'project.lock',
    'package-lock.json · 프로젝트 이름과 루트 의존성',
    lockMatches(pkg, lock, name)
  );
  const requirements = {
    files: ['tsconfig.json', 'eslint.config.mjs'],
    dependencies: [
      'react',
      'typescript',
      'eslint',
      'jest',
      'prettier',
      'zod',
      'react-hook-form',
    ],
    vendors: ['tokens', 'eslint-config', 'typescript-config'],
    scripts: ['test', 'lint'],
  };
  if (template === 'mobile') {
    mobile(project, requirements);
    mobileSettings(project, pkg, check);
  } else web(project, requirements);

  const { files, dependencies, vendors, scripts } = requirements;
  noticeRequirements(project, files);
  surfaceRequirements(project, requirements);
  if (project.options.openui)
    check(
      'project.openui',
      'package.json · OpenUI 설치 통계 스크립트 차단',
      pkg?.allowScripts?.['@openuidev/lang-core'] === false
    );
  const declared = { ...pkg?.dependencies, ...pkg?.devDependencies };
  if (
    template === 'admin' &&
    pkg &&
    !Object.hasOwn(declared, '@frontend-kit/core')
  )
    info(
      'project.legacy-admin',
      '현재 Admin은 공지 API에 @frontend-kit/core를 사용합니다. 이전 킷으로 만든 앱은 당시의 CLI로 확인하거나 preset save로 설정을 저장해 새 폴더에 생성하세요.'
    );
  checkVendors(project, vendors, declared, check);
  const missing = [...new Set(files)].filter(file => !inspect(target, file));
  const absent = dependencies.filter(key => !text(declared[key]));
  const invalid = scripts
    .filter(script =>
      typeof script === 'string'
        ? !text(pkg?.scripts?.[script])
        : pkg?.scripts?.[script[0]] !== script[1]
    )
    .map(script => (typeof script === 'string' ? script : script[0]));
  check('project.files', '필수 파일', missing.length === 0, missing);
  check('project.dependencies', '필수 의존성', absent.length === 0, absent);
  check(
    'project.scripts',
    'package.json 실행 명령',
    invalid.length === 0,
    invalid
  );
  const modules = stat(target)?.isDirectory()
    ? stat(join(target, 'node_modules'))
    : null;
  if (modules !== undefined)
    check('project.modules', 'node_modules 디렉터리', modules?.isDirectory());
  const ok = !checks.some(check => check.status === 'fail');
  if (modules === undefined)
    info(
      'project.modules',
      ok
        ? 'node_modules가 없습니다. 설치하려면 npm ci를 실행하세요.'
        : 'node_modules가 없습니다. 설치 전에 위 항목을 확인하세요.'
    );
  return { lines: checks.map(formatCheck), ok, checks };
}
