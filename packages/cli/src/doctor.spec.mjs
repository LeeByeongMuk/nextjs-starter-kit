import {
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { doctor } from './doctor.mjs';
import { parseOptions } from './options.mjs';
import { applyDelivery } from './variants/delivery.mjs';
import { applyFastlane } from './variants/fastlane.mjs';
import { noticeFiles } from './variants/notices.mjs';

const tools = {
  node: '26.13.1',
  npm: '11.20.0',
  has: () => true,
  jdk: () => true,
  sdk: () => true,
  xcode: () => true,
};
const name = 'kit-sample';
let target;
const path = file => join(target, file);

beforeEach(() => {
  target = mkdtempSync(join(tmpdir(), 'frontend-kit-doctor-'));
});
afterEach(() => rmSync(target, { recursive: true, force: true }));

function put(file, data = 'fixture') {
  mkdirSync(dirname(path(file)), { recursive: true });
  writeFileSync(path(file), data);
}
function json(file, data) {
  put(file, JSON.stringify(data));
}
function change(file, edit) {
  const data = JSON.parse(readFileSync(path(file), 'utf8'));
  edit(data);
  json(file, data);
}

function app(template, args, vendors, required, files, scripts) {
  const project = {
    target,
    name,
    ...parseOptions(['--template', template, ...args], name),
  };
  const version = '1.0.0';
  const dependencies = {
    react: version,
    zod: version,
    'react-hook-form': version,
  };
  const devDependencies = {
    jest: version,
    eslint: version,
    typescript: version,
    prettier: version,
  };
  for (const key of required) dependencies[key] = version;
  const root = { name, version, dependencies, devDependencies };
  const packages = { '': root };
  for (const id of Object.keys({ ...dependencies, ...devDependencies }))
    packages['node_modules/' + id] = { version };
  for (const vendor of [
    'tokens',
    'eslint-config',
    'typescript-config',
    ...vendors,
  ]) {
    const id = '@frontend-kit/' + vendor;
    const resolved = 'vendor/' + vendor;
    dependencies[id] = 'file:' + resolved;
    packages['node_modules/' + id] = { link: true, resolved };
    packages[resolved] = { name: id, version };
    const manifest = { ...packages[resolved] };
    if (vendor === 'core' && (project.options.notices || template === 'admin'))
      manifest.exports = { './notices': './src/notices.ts' };
    if (vendor === 'core' && template === 'admin')
      manifest.exports['./board'] = './src/board.ts';
    json(resolved + '/package.json', manifest);
  }
  for (const file of ['tsconfig.json', 'eslint.config.mjs', ...files])
    put(file);
  const manifest = {
    ...root,
    scripts: { test: 'jest', lint: 'eslint .', ...scripts },
  };
  if (template === 'mobile') {
    const { platforms, displayName, scheme, bundleId, androidPackage } =
      project.options;
    const expo = {
      name: displayName ?? name,
      slug: name,
      scheme: scheme ?? 'frontendkit',
      platforms,
    };
    if (platforms.includes('ios'))
      expo.ios = { bundleIdentifier: bundleId, buildNumber: '1' };
    if (platforms.includes('android'))
      expo.android = { package: androidPackage, versionCode: 1 };
    json('app.json', { expo });
    manifest.main = 'expo-router/entry';
    manifest.scripts.build = platforms
      .map(platform => 'expo export --platform ' + platform)
      .join(' && ');
    const assets = new Map([
      ['README.md', Buffer.from('guide')],
      ['.gitignore', Buffer.from('node_modules/')],
    ]);
    const context = {
      ...project,
      manifest,
      files: assets,
      asset: source => Buffer.from(source),
    };
    applyDelivery(context);
    applyFastlane(context);
    for (const [file, content] of assets) put(file, content);
  }
  json('package.json', manifest);
  json('package-lock.json', { name, version, lockfileVersion: 3, packages });
  return project;
}

const next = () =>
  app(
    'next',
    ['--bundler', 'webpack'],
    ['core', 'ui'],
    ['react-dom', 'next', 'tailwindcss', '@tailwindcss/postcss'],
    [
      'next.config.js',
      'src/styles/globals.css',
      'src/app/layout.tsx',
      'src/app/page.tsx',
      'postcss.config.js',
      'vendor/ui/src/Input.tsx',
      'vendor/ui/src/Button.tsx',
    ],
    {
      dev: 'next dev --webpack',
      build: 'next build --webpack',
      tsc: 'tsc',
      prettier: 'prettier',
    }
  );

const mobile = (...args) =>
  app(
    'mobile',
    ['--style', 'nativewind', '--ui', 'paper', ...args],
    ['core'],
    [
      'expo',
      'expo-router',
      'react-native',
      'expo-doctor',
      'nativewind',
      'tailwindcss',
      'babel-preset-expo',
      'react-native-reanimated',
      'react-native-worklets',
      'react-native-paper',
    ],
    [
      'src/app/_layout.tsx',
      'src/app/index.tsx',
      'metro.config.js',
      'src/shared/ui/global.css',
      'nativewind-env.d.ts',
      'babel.config.js',
      'tailwind.config.js',
      'src/shared/ui/controls/Input.tsx',
      'src/shared/ui/controls/Button.tsx',
    ],
    {
      dev: 'expo start',
      doctor: 'expo-doctor',
      'check:types': 'tsc',
      'check:format': 'prettier',
    }
  );

function errors(project, host = tools) {
  const result = doctor(project, host);
  expect(result.ok).toBe(false);
  return result.lines.filter(line => line.startsWith('!')).join('\n');
}

test('Next.js 설치 전에는 npm ci를 안내하고 디렉터리가 있으면 상태를 표시한다', () => {
  const project = next();
  const before = doctor(project, tools);
  expect(before.ok).toBe(true);
  expect(before.lines.join('\n')).toContain('npm ci');
  expect(before.checks.filter(item => item.status === 'info')).toEqual([
    expect.objectContaining({ id: 'project.modules' }),
  ]);
  mkdirSync(path('node_modules'));
  const after = doctor(project, tools);
  expect(after.ok).toBe(true);
  expect(after.lines.join('\n')).toContain('✓ node_modules');
  expect(after.checks.every(item => item.status === 'pass')).toBe(true);
});

test('개발 도구와 앱 설정의 문제를 구분하고 복구할 항목을 각각 제공한다', () => {
  const project = mobile(
    '--platforms',
    'ios',
    '--delivery',
    'eas',
    '--eas',
    'local'
  );
  rmSync(path('app.json'));
  rmSync(path('src/app/_layout.tsx'));
  change('package.json', pkg => {
    delete pkg.scripts.lint;
    delete pkg.dependencies['react-native'];
    delete pkg.devDependencies['react-native'];
  });
  const { checks, ok } = doctor(project, {
    ...tools,
    xcode: () => false,
    has: tool => tool !== 'fastlane',
  });
  expect(ok).toBe(false);
  expect(new Set(checks.map(item => item.id)).size).toBe(checks.length);
  const failures = checks.filter(item => item.status === 'fail');
  expect(failures.map(item => item.id).sort()).toEqual([
    'env.fastlane',
    'env.xcode',
    'expo.settings',
    'project.dependencies',
    'project.files',
    'project.lock',
    'project.scripts',
  ]);
  expect(failures.find(item => item.id === 'env.xcode').hint).toContain(
    'macOS'
  );
  expect(failures.filter(item => item.items).map(item => item.items)).toEqual([
    ['src/app/_layout.tsx'],
    ['react-native'],
    ['lint'],
  ]);
});

test('모바일에서 공지를 선택하면 공개 계약과 앱의 조회 경로를 확인한다', () => {
  const project = mobile('--notices');
  expect(errors(project)).toContain('vendor/core/src/notices.ts');
  put('vendor/core/src/notices.ts');
  for (const path of noticeFiles.mobile) put(path);
  expect(doctor(project, tools).ok).toBe(true);
  rmSync(path('src/app/notices/index.tsx'));
  expect(errors(project)).toContain('src/app/notices/index.tsx');
});

test('공지 패키지 이름은 같아도 누락되거나 다른 파일을 가리키는 공개 경로를 찾는다', () => {
  const project = mobile('--notices');
  put('vendor/core/src/notices.ts');
  for (const name of noticeFiles.mobile) put(name);
  for (const exports of [{}, { './notices': './src/index.ts' }]) {
    json('vendor/core/package.json', { name: '@frontend-kit/core', exports });
    expect(errors(project)).toContain('@frontend-kit/core/notices 공개 경로');
  }
});

test('Admin SCSS와 A2UI를 검사하고 선택하지 않은 UI 패키지는 요구하지 않는다', () => {
  const project = app(
    'admin',
    ['--ui', 'none', '--style', 'scss', '--a2ui'],
    ['core'],
    [
      'react-dom',
      'react-router',
      'vite',
      '@vitejs/plugin-react',
      'sass',
      '@a2ui/react',
      '@a2ui/web_core',
    ],
    [
      'src/styles/globals.css',
      'vendor/core/src/notices.ts',
      'vendor/core/src/board.ts',
      'index.html',
      'src/app/api/index.ts',
      'vite.config.ts',
      'src/app/main.tsx',
      'src/app/routes.tsx',
      'src/app/routes.module.scss',
      'src/shared/ui/controls/Input.tsx',
      'src/shared/ui/controls/Button.tsx',
      'src/views/a2ui/index.ts',
      'src/views/a2ui/ui/catalog.tsx',
      'scripts/a2ui-zod.cjs',
      'src/views/a2ui/ui/A2uiView.tsx',
      'src/views/a2ui/model/messages.ts',
    ],
    {
      dev: 'vite',
      'dev:api': 'vite --mode api',
      build: 'tsc --incremental false && vite build',
      'build:api': 'tsc --incremental false && vite build --mode api',
      tsc: 'tsc',
      prettier: 'prettier',
    }
  );
  expect(doctor(project, tools).ok).toBe(true);
  rmSync(path('src/views/a2ui/ui/catalog.tsx'));
  change('package.json', pkg => {
    delete pkg.dependencies.sass;
    delete pkg.scripts['build:api'];
  });
  const problems = errors(project);
  for (const label of ['catalog.tsx', 'sass', 'build:api'])
    expect(problems).toContain(label);
});

test.each([
  [
    '프로젝트 이름',
    lock => {
      lock.name = 'other';
    },
  ],
  [
    '루트 버전',
    lock => {
      lock.packages[''].version = '2.0.0';
    },
  ],
  [
    '운영 의존성',
    lock => {
      lock.packages[''].dependencies.next = '1.2.3';
    },
  ],
  [
    '개발 의존성',
    lock => {
      delete lock.packages[''].devDependencies.jest;
    },
  ],
  [
    '고정 버전과 설치 대상',
    lock => {
      lock.packages['node_modules/next'].version = '9.0.0';
    },
  ],
  [
    '누락된 패키지',
    lock => {
      delete lock.packages['node_modules/react'];
    },
  ],
  [
    '로컬 연결',
    lock => {
      lock.packages['node_modules/@frontend-kit/core'].resolved = 'outside';
    },
  ],
])('잠금 파일에서 %s 불일치를 찾는다', (_, edit) => {
  const project = next();
  change('package-lock.json', edit);
  expect(errors(project)).toContain('package-lock.json');
});

test('프로젝트의 명령을 실행하지 않고 임의 입력과 JSON 오류를 가린다', () => {
  const project = next();
  const secret = 'private-value';
  change('package.json', pkg => {
    pkg.name = secret;
    pkg.scripts.build =
      "node -e \"require('node:fs').writeFileSync('unexpected','private-value')\"";
    pkg.dependencies[secret] = 'file:../' + secret;
  });
  put('package-lock.json', '{"' + secret + '":');
  const result = doctor(project, {
    ...tools,
    npm: secret,
    node: '26.' + secret,
  });
  expect(result.ok).toBe(false);
  const output = result.lines.join('\n');
  expect(output).toContain('build');
  expect(output).not.toContain('npm ci');
  for (const value of [secret, target, name, 'unexpected']) {
    expect(output).not.toContain(value);
    expect(JSON.stringify(result.checks)).not.toContain(value);
  }
  expect(existsSync(path('unexpected'))).toBe(false);
});

test('로컬 파일의 하드링크와 중간 디렉터리의 심볼릭 링크를 거부한다', () => {
  const project = next();
  linkSync(path('package.json'), path('copy'));
  renameSync(path('vendor'), path('original'));
  symlinkSync(path('original'), path('vendor'), 'junction');
  const problems = errors(project);
  expect(problems).toContain('! package.json');
  expect(problems).toContain('vendor/core/package.json');
  expect(problems).toContain('vendor/ui/src/Input.tsx');
});

test('연결된 앱 경로나 설치 디렉터리를 신뢰하지 않는다', () => {
  const project = next();
  symlinkSync(path('src'), path('node_modules'), 'junction');
  expect(errors(project)).toContain('node_modules');
  symlinkSync(target, path('alias'), 'junction');
  expect(errors({ ...project, target: path('alias') })).toContain(
    'package.json'
  );
});

test('실제 생성기가 구성한 iOS와 Android 배포 파일, 앱 설정과 실행 명령을 대조한다', () => {
  const project = mobile(
    '--delivery',
    'xcode,gradle,fastlane,eas',
    '--eas',
    'local,cloud',
    '--scheme',
    'starter',
    '--display-name',
    '표시 이름'
  );
  expect(doctor(project, tools).ok).toBe(true);
  change('app.json', app => {
    app.expo.ios.bundleIdentifier = 'other.app';
  });
  change('eas.json', eas => {
    delete eas.build.local.android;
  });
  change('package.json', pkg => {
    delete pkg.scripts['ios:upload'];
    delete pkg.scripts['fastlane:android:beta'];
    delete pkg.dependencies['react-native-paper'];
  });
  rmSync(path('scripts/release.gradle'));
  rmSync(path('babel.config.js'));
  const problems = errors(project);
  for (const label of [
    'app.json',
    'eas.json',
    'ios:upload',
    'fastlane:android:beta',
    'release.gradle',
    'babel.config.js',
    'react-native-paper',
  ])
    expect(problems).toContain(label);
  expect(problems).not.toContain('표시 이름');
});

test('개발 도구의 표시 이름과 실행 파일이 다른 경우에도 플랫폼별 ID가 고정된다', () => {
  const project = mobile(
    '--platforms',
    'ios,android',
    '--delivery',
    'xcode,gradle'
  );
  const { checks, lines, ok } = doctor(project, {
    ...tools,
    xcode: () => false,
    jdk: () => 'javac -version 시간 초과',
    sdk: () => 'Build-Tools 설치 확인',
    has: command => command !== 'pod',
  });
  expect(ok).toBe(false);
  expect(lines).toContain('! JDK · javac -version 시간 초과');
  expect(lines).toContain('! Android SDK · Build-Tools 설치 확인');
  expect(
    checks
      .filter(check => check.status === 'fail')
      .map(check => check.id)
      .sort()
  ).toEqual(['env.android-sdk', 'env.javac', 'env.pod', 'env.xcode']);
});

test.each([
  ['gradle', []],
  ['fastlane', []],
  ['eas', ['--eas', 'local']],
  ['eas', ['--eas', 'local,cloud']],
  ['gradle,eas', ['--eas', 'cloud']],
  ['fastlane,eas', ['--eas', 'cloud']],
])(
  'Android 로컬 빌드에서는 JDK와 SDK를 한 번씩 검사한다 (%s %j)',
  (delivery, flags) => {
    const project = mobile(
      '--platforms',
      'android',
      '--delivery',
      delivery,
      ...flags
    );
    const jdk = import.meta.jest.fn(() => true);
    const sdk = import.meta.jest.fn(() => true);
    const { ok, checks } = doctor(project, { ...tools, jdk, sdk });
    expect(ok).toBe(true);
    expect(jdk).toHaveBeenCalledTimes(1);
    expect(jdk).toHaveBeenCalledWith(target);
    expect(sdk).toHaveBeenCalledTimes(1);
    expect(checks).toEqual(
      expect.arrayContaining([
        { id: 'env.javac', label: 'JDK', status: 'pass' },
        { id: 'env.android-sdk', label: 'Android SDK', status: 'pass' },
      ])
    );
  }
);

test.each([
  ['웹', next],
  ['모바일 기본값', () => mobile()],
  [
    'iOS',
    () =>
      mobile(
        '--platforms',
        'ios',
        '--delivery',
        'fastlane,eas',
        '--eas',
        'local'
      ),
  ],
  ['Xcode 단독', () => mobile('--delivery', 'xcode')],
  ['EAS Cloud', () => mobile('--delivery', 'eas')],
])('%s에서는 Android 진단을 호출하지 않는다', (_, create) => {
  const android = import.meta.jest.fn();
  const { ok, checks } = doctor(create(), {
    ...tools,
    jdk: android,
    sdk: android,
  });
  expect(ok).toBe(true);
  expect(android).not.toHaveBeenCalled();
  expect(checks.map(item => item.id)).not.toContain('env.javac');
  expect(checks.map(item => item.id)).not.toContain('env.android-sdk');
});

test('Android에서 EAS Cloud만 선택하면 로컬 네이티브 도구를 요구하지 않는다', () => {
  const project = mobile('--platforms', 'android', '--delivery', 'eas');
  const cloud = {
    ...tools,
    has: command => ['git', 'eas'].includes(command),
    xcode: () => false,
  };
  expect(doctor(project, cloud).ok).toBe(true);
  expect(errors(project, { ...cloud, has: name => name === 'git' })).toContain(
    'EAS CLI'
  );
  change('package.json', pkg => {
    pkg.scripts.build = 'expo export --platform ios';
  });
  expect(errors(project, cloud)).toContain('Expo 번들 대상');
});

test('기본 도구와 선택한 iOS 빌드에 필요한 도구가 없으면 실패한다', () => {
  const project = mobile(
    '--platforms',
    'ios',
    '--delivery',
    'fastlane,eas',
    '--eas',
    'local'
  );
  const problems = errors(project, {
    ...tools,
    has: () => false,
    xcode: () => false,
  });
  for (const label of [
    'Git',
    'Xcode',
    'CocoaPods',
    'Fastlane',
    'Bundler',
    'EAS CLI',
  ])
    expect(problems).toContain(label);
  expect(problems).not.toContain('Android SDK');
});
