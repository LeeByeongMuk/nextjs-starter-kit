const kit = '@frontend-kit/ui';
const controls = '@shared/ui/controls';
const source = 'src/shared/ui/controls';

function moveControls(files) {
  for (const [path, bytes] of files) {
    if (!path.startsWith('vendor/ui/')) continue;
    if (path.startsWith('vendor/ui/src/')) {
      files.set(path.replace('vendor/ui/src', source), bytes);
    }
    files.delete(path);
  }
}

function updateImports(text) {
  const updated = text.replaceAll(kit, controls);
  // 별칭이 바뀐 import만 @shared/api와 @shared/lib 뒤로 옮긴다.
  const imports = [...updated.matchAll(/^import [^;]+ from '(@[^']+)';\n/gm)];
  const current = imports.find(([, name]) => name === controls);
  if (!current) return updated;
  const last = imports.findLast(
    entry => entry.index > current.index && entry[1] < controls
  );
  if (!last) return updated;
  const end = last.index + last[0].length;
  return (
    updated.slice(0, current.index) +
    updated.slice(current.index + current[0].length, end) +
    current[0] +
    updated.slice(end)
  );
}

function updateGuide(text) {
  return text
    .replace('웹 UI를 제공하는 `@frontend-kit/ui`, ', '')
    .replace('`vendor/`에는 UI, 색상,', '`vendor/`에는 색상,')
    .replaceAll(
      "`@import '@frontend-kit/ui/styles.css'`",
      "`@import '../shared/ui/controls/styles.css'`"
    )
    .replaceAll('@frontend-kit/ui/styles.css', `${source}/styles.css`)
    .replaceAll(kit, controls)
    .replaceAll('vendor/ui/src', source)
    .replace('패키지 내부 소스', '컨트롤 소스');
}

function updateConfig(path, text) {
  switch (path) {
    case 'jest.config.ts':
    case 'jest.config.mjs':
      return text
        .replace(
          /const uiSource = [\s\S]+?  : appRoot;/,
          'const rootDir = appRoot;'
        )
        .replace(
          "[resolve(appRoot, 'src'), uiSource]",
          "[resolve(appRoot, 'src')]"
        );
    case 'next.config.js':
      return text.replace(", '@frontend-kit/ui'", '');
    case 'vendor/eslint-config/fsd.mjs':
      return text.replace(/^ +'@frontend-kit\/ui(?:\/styles\.css)?',\n/gm, '');
    case 'src/styles/globals.css':
      return text.replace(
        '@frontend-kit/ui/styles.css',
        '../shared/ui/controls/styles.css'
      );
    default:
      return path.startsWith('src/') || path === 'jest.setup.ts'
        ? updateImports(text)
        : text;
  }
}

/** 패키지 의존성을 제거하고 앱의 HTML 컨트롤을 공개 경로에 둔다. */
export function applyControls({ template, options, files, manifest }) {
  if (options.ui !== 'none' || !['next', 'admin'].includes(template)) return;
  const { dependencies } = JSON.parse(files.get('vendor/ui/package.json'));
  manifest.dependencies.sonner = dependencies.sonner;
  delete manifest.dependencies[kit];
  moveControls(files);

  for (const [path, bytes] of files) {
    if (!/\.(?:md|mjs|js|tsx?|css)$/.test(path)) continue;
    const before = bytes.toString();
    if (!before.includes(kit) && !before.includes('vendor/ui/')) continue;
    const updated = path.endsWith('.md')
      ? updateGuide(before)
      : updateConfig(path, before);
    if (updated !== before) files.set(path, Buffer.from(updated));
  }

  const guide =
    '\n## HTML 컨트롤\n\n`src/shared/ui/controls`에서 버튼·입력·대화상자와 알림을 관리합니다. 화면에서는 `@shared/ui/controls`로 가져오세요. `Dialog`는 브라우저의 `<dialog>`를 사용하고 알림은 Sonner로 표시합니다.\n';
  files.set(
    'README.md',
    Buffer.concat([files.get('README.md'), Buffer.from(guide)])
  );
}
