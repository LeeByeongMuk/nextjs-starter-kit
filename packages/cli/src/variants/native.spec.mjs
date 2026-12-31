import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { assembleTemplate } from '../../scripts/assembleTemplate.mjs';
import { applyNative } from './native.mjs';

const assets = join(import.meta.dirname, '../../template-assets/variants');
const kit = '@frontend-kit/ui-native';
const controls = 'src/shared/ui/controls';
const combinations = ['stylesheet', 'nativewind', 'uniwind'].flatMap(style =>
  ['kit', 'paper', 'reusables', 'none']
    .filter(ui => style !== 'stylesheet' || ui !== 'reusables')
    .map(ui => [style, ui])
);
let original;

beforeAll(() => {
  const snapshot = assembleTemplate('mobile');
  original = new Map(
    Object.entries(snapshot.files).map(([path, data]) => [
      path,
      Buffer.from(data, 'base64'),
    ])
  );
}, 30000);

function project(style, ui) {
  const files = new Map(original);
  const manifest = JSON.parse(files.get('package.json'));
  files.delete('package.json');
  files.delete('package-lock.json');
  applyNative({
    template: 'mobile',
    options: { style, ui },
    files,
    manifest,
    asset: path => readFileSync(join(assets, path)),
  });
  return {
    files,
    manifest,
    read: path => files.get(path)?.toString('utf8'),
  };
}

test('기본 조합은 Expo 앱과 공통 UI 원본을 유지한다', () => {
  const { files, manifest } = project('stylesheet', 'kit');
  expect(manifest).toEqual(JSON.parse(original.get('package.json')));
  for (const [path, bytes] of files) expect(bytes).toBe(original.get(path));
});

test.each(combinations)(
  '%s + %s에서는 선택한 네이티브 스타일과 UI만 연결한다',
  (style, ui) => {
    const { files, manifest, read } = project(style, ui);
    const dependencies = {
      ...manifest.dependencies,
      ...manifest.devDependencies,
    };
    const layout = read('src/app/_layout.tsx');
    const form = read('src/features/project-preview/ui/ProjectForm.tsx');
    const preview = read('src/views/preview/ui/PreviewView.tsx');

    expect(Object.hasOwn(dependencies, kit)).toBe(ui === 'kit');
    expect(files.has('vendor/ui-native/package.json')).toBe(ui === 'kit');
    expect(files.has(`${controls}/index.ts`)).toBe(ui !== 'kit');
    expect(Object.hasOwn(dependencies, 'react-native-paper')).toBe(
      ui === 'paper'
    );
    expect(files.has(`${controls}/LICENSE`)).toBe(ui === 'reusables');
    expect(layout.includes('PaperProvider')).toBe(ui === 'paper');
    for (const path of [
      'README.md',
      'AGENTS.md',
      'PRODUCT.md',
      '.agents/rules/architecture/mobile.md',
      '.agents/rules/code-style/code-conventions.md',
      'tests/controls.spec.tsx',
    ]) {
      expect(read(path).includes(kit)).toBe(ui === 'kit');
    }
    for (const source of [layout, form, preview]) {
      expect(source).toContain(ui === 'kit' ? kit : '@shared/ui/controls');
    }
    if (ui !== 'kit') {
      expect(read('jest.config.mjs')).not.toContain(kit);
      expect(read(`${controls}/usePalette.ts`)).toContain(
        '@frontend-kit/tokens'
      );
      expect(read('src/shared/ui/Screen.tsx')).toContain("from './controls'");
    }
    expect(files.has('src/shared/ui/global.css')).toBe(style !== 'stylesheet');
    expect(files.has('metro.config.js')).toBe(style !== 'stylesheet');
    expect(files.has('babel.config.js')).toBe(style === 'nativewind');
    expect(files.has('tailwind.config.js')).toBe(style === 'nativewind');
    expect(Object.hasOwn(dependencies, 'react-native-reanimated')).toBe(
      style === 'nativewind'
    );
    expect(Object.hasOwn(dependencies, 'react-native-worklets')).toBe(
      style === 'nativewind'
    );
    for (const engine of ['nativewind', 'uniwind']) {
      expect(Object.hasOwn(dependencies, engine)).toBe(style === engine);
      expect(files.has(`${engine}-env.d.ts`)).toBe(style === engine);
    }
    if (style === 'stylesheet') {
      expect(dependencies.tailwindcss).toBeUndefined();
      expect(form).toContain('StyleSheet.create');
      expect(preview).toContain('StyleSheet.create');
    } else {
      expect(dependencies.tailwindcss).toMatch(
        style === 'nativewind' ? /^3\./ : /^4\./
      );
      expect(layout).toContain("import '@shared/ui/global.css'");
      expect(form).toContain('className="gap-6"');
      expect(preview).toContain('className="grow items-center');
      expect(read('metro.config.js')).toContain(`${style}/metro`);
      expect(manifest.scripts['check:format']).toContain('metro.config.js');
      expect(JSON.parse(read('tsconfig.json')).include).toContain(
        `${style}-env.d.ts`
      );
      expect(read('README.md')).toContain('className');
    }
  }
);

test('Paper의 입력과 터치 효과를 폼에 연결하고 초점 복귀는 네이티브 참조를 유지한다', () => {
  const { read } = project('stylesheet', 'paper');
  expect(read(`${controls}/Input.tsx`)).toContain(
    "import { Text, TextInput } from 'react-native-paper'"
  );
  expect(read(`${controls}/Checkbox.tsx`)).toContain('<TouchableRipple');
  expect(read(`${controls}/Button.tsx`)).toContain(
    "ComponentProps<typeof Pressable>['ref']"
  );
  expect(read('README.md')).toContain('React Native Paper');
});

test.each(['nativewind', 'uniwind'])(
  'Reusables의 %s 레지스트리 출처와 라이선스를 포함한다',
  style => {
    const { read } = project(style, 'reusables');
    expect(read(`${controls}/Button.tsx`)).toContain('buttonVariants[variant]');
    expect(read(`${controls}/Input.tsx`)).toContain('className=');
    expect(read(`${controls}/LICENSE`)).toContain(
      'Copyright (c) 2025 Founded Labs'
    );
    expect(read('README.md')).toContain(`registry/src/${style}/components/ui`);
    expect(read('README.md')).toContain(`${controls}/LICENSE`);
  }
);
