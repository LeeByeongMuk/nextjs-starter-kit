const kitUi = '@frontend-kit/ui-native';
const sharedUi = '@shared/ui/controls';
const controls = 'src/shared/ui/controls';
const layout = 'src/app/_layout.tsx';
const form = 'src/features/project-preview/ui/ProjectForm.tsx';
const preview = 'src/views/preview/ui/PreviewView.tsx';
const mobileRules = '.agents/rules/architecture/mobile.md';

function edit(files, path, ...changes) {
  let contents = files.get(path).toString('utf8');
  for (const [before, after] of changes) {
    const updated = contents.replace(before, after);
    if (updated === contents)
      throw new Error(`모바일 템플릿 원본을 확인해 주세요. ${path}`);
    contents = updated;
  }
  files.set(path, Buffer.from(contents));
}

function useClasses({ files }) {
  edit(
    files,
    preview,
    ['Image, StyleSheet, Text, View', 'Image, Text, View'],
    [
      'style={styles.content}',
      'className="grow items-center justify-center gap-4 py-10"',
    ],
    [
      'style={styles.icon}',
      'className="mb-3 h-[84px] w-[84px] rounded-[20px]"',
    ],
    [
      'style={[styles.name, { color: colors.ink }]}',
      `className="text-center text-[34px] font-bold tracking-[-0.8px]"
          style={{ color: colors.ink }}`,
    ],
    [
      '<Text style={[styles.description, { color: colors.muted }]}>',
      `<Text
            className="text-center text-[17px] leading-[27px]"
            style={{ color: colors.muted }}
          >`,
    ],
    [/\nconst styles = StyleSheet\.create\([\s\S]+$/, '']
  );
  edit(
    files,
    form,
    ['Keyboard, StyleSheet, View', 'Keyboard, View'],
    ['style={styles.form}', 'className="gap-6"'],
    ['style={styles.description}', 'className="gap-2"'],
    ['style={styles.actions}', 'className="gap-2"'],
    [/\nconst styles = StyleSheet\.create\([\s\S]+$/, '']
  );
  edit(
    files,
    'src/shared/ui/Loading.tsx',
    ['StyleSheet, View', 'View'],
    ['style={styles.content}', 'className="gap-5 py-4"'],
    [/\nconst styles = StyleSheet\.create\([\s\S]+$/, '']
  );
}

function configureStyles(context) {
  const {
    options: { style },
    files,
    asset,
    manifest,
  } = context;
  const configs = ['metro.config.js'];
  if (style === 'nativewind') {
    Object.assign(manifest.dependencies, {
      nativewind: '4.2.7',
      'react-native-reanimated': '4.7.1',
      'react-native-worklets': '0.13.3',
    });
    Object.assign(manifest.devDependencies, {
      'babel-preset-expo': '58.0.32',
      tailwindcss: '3.4.19',
    });
    configs.push('babel.config.js', 'tailwind.config.js');
  } else {
    Object.assign(manifest.dependencies, {
      uniwind: '1.14.1',
      tailwindcss: '4.3.3',
    });
  }

  for (const config of configs)
    files.set(config, asset(`native/${style}/${config}`));
  const env = `${style}-env.d.ts`;
  files.set(
    env,
    Buffer.from(
      `/// <reference types="${style}/types" />\ndeclare module '*.css';\n`
    )
  );
  files.set('src/shared/ui/global.css', asset(`native/${style}/global.css`));
  edit(files, 'tsconfig.json', [
    '["src", "tests", "jest.setup.ts"]',
    style === 'nativewind'
      ? `["src", "tests", "jest.setup.ts", "${env}"]`
      : `[
    "src",
    "tests",
    "jest.setup.ts",
    "${env}",
    ".expo/uniwind-types.d.ts"
  ]`,
  ]);
  edit(files, layout, [/^/, "import '@shared/ui/global.css';\n\n"]);
  edit(files, 'jest.setup.ts', [
    /$/,
    "jest.mock('@shared/ui/global.css', () => ({}));\n",
  ]);
  for (const key of ['check:format', 'prettier:fix'])
    manifest.scripts[key] += ` ${env} ${configs.join(' ')}`;
  useClasses(context);
}

function localControls({ files, manifest }) {
  delete manifest.dependencies[kitUi];
  for (const [path, content] of files) {
    if (path.startsWith('vendor/ui-native/')) {
      if (path.startsWith('vendor/ui-native/src/')) {
        files.set(path.replace('vendor/ui-native/src', controls), content);
      }
      files.delete(path);
    } else if (
      /^(?:src|tests)\/.+\.tsx$/.test(path) &&
      content.includes(kitUi)
    ) {
      if (path.startsWith('src/shared/')) {
        edit(files, path, [
          /^(import .+ from )'@frontend-kit\/ui-native';\n([\s\S]+?;\n)\n/,
          `$2\n$1'./controls';\n${path.endsWith('/Screen.tsx') ? '\n' : ''}`,
        ]);
      } else {
        edit(files, path, [kitUi, sharedUi]);
        if (path === 'src/views/board/ui/BoardView.tsx') {
          edit(files, path, [
            /^(import .+ from '@shared\/ui\/controls';\n)(import type \{ Spec \} from '@json-render\/core';\n[\s\S]*?from '@json-render\/react-native';\n)/m,
            '$2$1',
          ]);
        }
      }
    }
  }
  edit(
    files,
    'jest.config.mjs',
    ['dirname, relative', 'relative'],
    [
      /const uiSource =[\s\S]+?const sources = .+;/,
      "const rootDir = appRoot;\nconst sources = [resolve(appRoot, 'src')];",
    ]
  );
  edit(
    files,
    'README.md',
    ['vendor/ui-native/src/`  ', `${controls}/\``],
    [', `@frontend-kit/ui-native`', '']
  );
  for (const path of [
    'AGENTS.md',
    'PRODUCT.md',
    mobileRules,
    '.agents/rules/code-style/code-conventions.md',
  ]) {
    edit(files, path, [kitUi, sharedUi]);
  }
  edit(
    files,
    mobileRules,
    ["  - 'vendor/ui-native/**'\n", ''],
    ['React Native만 사용하며', '네이티브 컨트롤을 제공하며']
  );
  edit(files, '.agents/rules/code-style/code-conventions.md', [
    '같은 패키지',
    '같은 모듈',
  ]);
}

function usePaper({ files, asset, manifest }) {
  manifest.dependencies['react-native-paper'] = '5.15.5';
  edit(
    files,
    layout,
    [
      "import { Suspense } from 'react';",
      "import { Suspense } from 'react';\nimport { PaperProvider } from 'react-native-paper';",
    ],
    [
      'export default function RootLayout() {',
      `export default function RootLayout() {
  return (
    <PaperProvider>
      <Navigation />
    </PaperProvider>
  );
}

function Navigation() {`,
    ]
  );
  files.set(`${controls}/Input.tsx`, asset('native/paper/Input.tsx'));
  edit(files, `${controls}/Button.tsx`, [
    "import { Pressable, StyleSheet, Text } from 'react-native';",
    "import { Pressable, StyleSheet } from 'react-native';\nimport { Text } from 'react-native-paper';",
  ]);
  edit(
    files,
    `${controls}/Checkbox.tsx`,
    [
      "import { Pressable, StyleSheet, Text, View } from 'react-native';",
      "import { StyleSheet, View } from 'react-native';\nimport { Text, TouchableRipple } from 'react-native-paper';",
    ],
    [/Pressable/g, 'TouchableRipple'],
    ['<TouchableRipple\n', '<TouchableRipple\n      borderless\n'],
    [
      /      <View[\s\S]+?<\/Text>/,
      children => `      <>\n${children.replace(/^/gm, '  ')}\n      </>`,
    ]
  );
  edit(files, 'tests/controls.spec.tsx', [
    'expect(input).toHaveStyle({ borderWidth: 2 });',
    `expect(screen.getAllByTestId('text-input-outline')[0]).toHaveStyle({
      borderWidth: 2,
    });`,
  ]);
}

function useReusables({ files, asset }) {
  for (const control of ['Button.tsx', 'Input.tsx']) {
    files.set(`${controls}/${control}`, asset(`native/reusables/${control}`));
  }
  files.set(`${controls}/LICENSE`, asset('native/reusables/LICENSE'));
}

function describeChoices({ files, options: { style, ui } }) {
  const styleGuide = {
    stylesheet:
      'React Native의 `StyleSheet.create()`로 화면과 컨트롤의 스타일을 정의합니다.',
    nativewind:
      '[NativeWind](https://www.nativewind.dev/docs/getting-started/installation) 4와 Tailwind CSS 3을 사용합니다. 클래스 탐색 범위는 `tailwind.config.js`에서 설정하며 `babel.config.js`에서 JSX 변환을 연결합니다.',
    uniwind:
      '[Uniwind](https://docs.uniwind.dev/quickstart)와 Tailwind CSS 4를 사용합니다. 클래스 탐색 범위는 CSS의 `@source`로 지정합니다.',
  }[style];
  const uiGuide = {
    kit: 'Frontend Kit Native가 제공하는 컨트롤을 사용합니다.',
    paper:
      '[React Native Paper](https://reactnativepaper.com/)의 `PaperProvider`를 루트 레이아웃에 두고 `TouchableRipple`, `Text`, `TextInput`으로 체크박스와 버튼, 입력란을 구성합니다.',
    reusables: `[React Native Reusables의 버튼과 입력란](https://github.com/founded-labs/react-native-reusables/tree/7df9e76c65c6f866a0865aa2697635c162d3484f/packages/registry/src/${style}/components/ui)을 앱에 맞게 수정했습니다. 버튼 변형과 색상은 기기 테마를 따르고, 글자 크기에 맞게 터치 영역이 늘어납니다. 원본의 [MIT 라이선스](${controls}/LICENSE)를 함께 보관하세요.`,
    none: '별도 UI 라이브러리 없이 React Native의 `Pressable`, `TextInput`, `Modal` 등으로 컨트롤을 구성합니다.',
  }[ui];
  const styles =
    style === 'stylesheet'
      ? styleGuide
      : `${styleGuide} ` +
        '`metro.config.js`가 `src/shared/ui/global.css`를 읽어 네이티브 스타일을 생성합니다. 편집 폼과 미리보기의 `className`을 수정해 보세요. 설정을 바꾼 뒤에는 `npm run dev -- --clear`로 캐시를 비우세요.';
  edit(files, 'README.md', [
    '## 코드 위치',
    `## 스타일과 UI\n\n${styles}\n\n${uiGuide}\n\n## 코드 위치`,
  ]);
  edit(files, 'AGENTS.md', [
    '- 앱 디렉터리에서',
    `- ${styleGuide} ${uiGuide}\n- 앱 디렉터리에서`,
  ]);
  if (style !== 'stylesheet')
    edit(files, mobileRules, [
      '웹 CSS와 DOM 전용 API를 가져오지 않는다.',
      '스타일은 `src/shared/ui/global.css`에서 Metro로 컴파일하고, 화면의 `className`과 기기별 동적 스타일을 함께 사용한다. 웹 UI와 DOM 전용 API를 가져오지 않는다.',
    ]);
}

/** 기본 모바일 앱은 그대로 유지하고 선택한 네이티브 스타일과 컨트롤만 조립한다. */
export function applyNative(context) {
  const {
    template,
    options: { style, ui },
  } = context;
  if (template !== 'mobile' || (style === 'stylesheet' && ui === 'kit')) return;
  if (style !== 'stylesheet') configureStyles(context);
  if (ui !== 'kit') localControls(context);
  if (ui === 'paper') usePaper(context);
  if (ui === 'reusables') useReusables(context);
  describeChoices(context);
}
