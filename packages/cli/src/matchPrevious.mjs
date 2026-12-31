import { createHash } from 'node:crypto';

import { projectFile, readBytes } from './readConfig.mjs';
import { effectsGuide } from './variants/a2ui.mjs';
import { needsEffects } from './variants/surfaces.mjs';

function conflict(paths) {
  throw new Error(
    '기존 앱의 파일이 킷 원본과 다릅니다. ' +
      paths.join(', ') +
      '\n변경 내용을 보존하려면 preset save로 설정을 저장한 뒤 새 폴더에 생성해 비교하세요.'
  );
}

function read(target, path) {
  const file = projectFile(target, path);
  if (!file) conflict([path]);
  return readBytes(file, 1024 * 1024);
}

// 70d4b11에서 생성한 원본만 지원한다. 파일 순서대로 바이트 수와 ':'를 붙인 후 SHA-256으로 대조한다.
function restoreGroup(original, target, paths, expected) {
  const digest = createHash('sha256');
  for (const path of paths) {
    const bytes = read(target, path);
    digest.update(bytes.length + ':').update(bytes);
    original.set(path, bytes);
  }
  if (digest.digest('hex') !== expected) conflict(paths);
}

function restoreNotices(original, { template, options, target }) {
  if (template === 'admin') {
    restoreGroup(
      original,
      target,
      [
        'src/app/api/index.ts',
        'src/app/api/index.spec.tsx',
        'vendor/core/package.json',
      ],
      '34f45693fd4ab1ba500f8ceb2b0f8b4b8a0e9c653dcf1f515f1d85f712a8ff3f'
    );
    original.delete('vendor/core/src/board.ts');
    return;
  }
  if (!options.notices) return;
  if (template === 'mobile') {
    restoreGroup(
      original,
      target,
      [
        'src/entities/notice/api/noticeService.ts',
        'src/entities/notice/index.ts',
        'src/entities/notice/model/useNotice.ts',
        'src/views/notice-list/ui/NoticeListView.tsx',
      ],
      options.ui === 'kit'
        ? '39654384fb17afef7b9571df8733ab0528a44ee1286c21f60d21e5c0d00ea56e'
        : '5f9278baf1f11465dece34fabb303eb0178210c6dd9f4ef43b48c15454599f6e'
    );
    original.delete('src/entities/notice/ui/NoticeRow.tsx');
    return;
  }
  const path = 'src/views/notices/ui/Notices';
  const files = [path + '.tsx'];
  if (options.style === 'css-modules') files.push(path + '.module.css');
  if (options.style === 'scss') files.push(path + '.module.scss');
  restoreGroup(
    original,
    target,
    files,
    {
      tailwind:
        'ec0c600bda1d73373e19b7d7cb44c3d1eaf7557786c21c973755c4d754463485',
      'css-modules':
        'ccdfd5cea1a65e8ffd6ee5d777ec1f25ad4c03d5dc006829480a358d2e85287e',
      scss: '0e0b0bb67cc0f452e201474404efc7bca6e7359284f19fe4929167389b49ba1e',
    }[options.style]
  );
}

function restoreA2ui(original, { template, options }, base) {
  if (!options.a2ui) return;
  const guide = original
    .get('README.md')
    .toString()
    .replace(
      effectsGuide,
      'SDK에서 Zod 4에 없는 `ZodEffects`를 참조해 빌드 경고가 표시될 수 있습니다.'
    );
  original.set('README.md', Buffer.from(guide));
  if (needsEffects(template, options)) {
    const config = template === 'admin' ? 'vite.config.ts' : 'next.config.js';
    original.delete('scripts/a2ui-zod.cjs');
    original.set(config, base().get(config));
  }
  if (template !== 'next') return;
  const file = {
    tailwind: 'layout.tsx',
    'css-modules': 'layout.module.css',
    scss: 'layout.module.scss',
  }[options.style];
  const path = 'src/app/' + file;
  const previous = original
    .get(path)
    .toString()
    .replace('mb-8 flex flex-wrap gap-x-5', 'mb-8 flex gap-5')
    .replace('  flex-wrap: wrap;\n  column-gap: 1.25rem;', '  gap: 1.25rem;');
  original.set(path, Buffer.from(previous));
}

// 새 도구의 스크립트가 불러오거나 실행하므로 add가 바꾸지 않아도 원본과 대조한다.
const sharedScripts = {
  'scripts/delivery.mjs': ['xcode', 'gradle', 'eas'],
  'scripts/check-native.mjs': ['xcode', 'gradle', 'fastlane'],
  'scripts/release.gradle': ['gradle', 'fastlane'],
};

function checkDelivery({ target, template, options }, updated, original) {
  if (template !== 'mobile') return;
  const added = updated.options.delivery.filter(
    tool => !options.delivery.includes(tool)
  );
  const changed = Object.entries(sharedScripts)
    .filter(([path, tools]) => {
      const current = original.get(path);
      return (
        current &&
        tools.some(tool => added.includes(tool)) &&
        !read(target, path).equals(current)
      );
    })
    .map(([path]) => path);
  if (changed.length) conflict(changed);
}

/** add가 이전 앱을 갱신할 때도 기존 파일 전체를 쓰기 직전에 다시 대조한다. */
export function matchPrevious(project, updated, original, base) {
  const { target, template, options } = project;
  checkDelivery(project, updated, original);
  const fsd = 'vendor/eslint-config/fsd.mjs';
  const current = original.get(fsd);
  const previous = Buffer.from(
    current.toString().replace("          '@frontend-kit/core/board',\n", '')
  );
  const actual = read(target, fsd);
  if (!actual.equals(previous) || current.equals(previous)) {
    if (!actual.equals(current) && updated.options.board && !options.board)
      conflict([fsd]);
    const required = [];
    if (template === 'admin') required.push('vendor/core/src/board.ts');
    if (needsEffects(template, options)) required.push('scripts/a2ui-zod.cjs');
    if (template === 'mobile' && options.notices)
      required.push('src/entities/notice/ui/NoticeRow.tsx');
    for (const path of required)
      if (!projectFile(target, path)) conflict([path, fsd]);
    return;
  }
  original.set(fsd, previous);
  if (options.ui === 'base') {
    const dialog = 'vendor/ui/src/Dialog.tsx';
    if (!read(target, dialog).equals(original.get(dialog)))
      restoreGroup(
        original,
        target,
        [dialog],
        '78ba830a4bf7fee404802f3650bf0eb13c5b6a7953a6ee29d39637fa38f42e50'
      );
  }
  restoreNotices(original, project);
  restoreA2ui(original, project, base);
}
