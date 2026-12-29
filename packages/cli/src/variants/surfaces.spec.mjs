import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { assembleBundle } from '../../scripts/assembleTemplate.mjs';
import adaptEffects from '../../template-assets/variants/a2ui/zod.cjs';
import { projectEntries } from '../createProject.mjs';
import { parseOptions } from '../options.mjs';
import { applySurfaces } from './applySurfaces.mjs';
import { surfaces } from './surfaces.mjs';

let snapshots;
beforeAll(() => {
  snapshots = assembleBundle().templates;
}, 90000);

function create(template, ...flags) {
  const name = 'example';
  const profile = parseOptions(['--template', template, ...flags], name);
  const entries = projectEntries(snapshots[template], { name, ...profile });
  const files = new Map(
    entries.map(({ segments, content }) => [
      segments.join('/'),
      content.toString(),
    ])
  );
  const manifest = JSON.parse(files.get('package.json'));
  return {
    files,
    manifest,
    lock: JSON.parse(files.get('package-lock.json')).packages,
  };
}

test.each([
  ['next', 'board', 'src/app/board/page.tsx', '@json-render/react'],
  ['mobile', 'board', 'src/app/board.tsx', '@json-render/react-native'],
  ['admin', 'builder', 'src/views/page-builder/index.ts', '@puckeditor/core'],
  ['admin', 'mcp', 'mcp/server.ts', '@modelcontextprotocol/server'],
  ['next', 'assistant', 'src/app/assistant/page.tsx', '@ag-ui/client'],
  ['next', 'openui', 'src/app/openui/page.tsx', '@openuidev/react-lang'],
  ['next', 'live', 'src/app/live/page.tsx', null],
])(
  '%s의 %s만 선택하면 필요한 화면과 잠금 버전만 포함한다',
  (template, feature, entry, sdk) => {
    const { files, manifest, lock } = create(template, '--' + feature);
    expect(files.has(entry)).toBe(true);
    const packages = { ...manifest.dependencies, ...manifest.devDependencies };
    if (sdk) expect(packages[sdk]).toBe(lock['node_modules/' + sdk].version);
    for (const [key, spec] of Object.entries(surfaces(template))) {
      if (key === feature) continue;
      for (const id of [...(spec.packages ?? []), ...(spec.dev ?? [])]) {
        expect(packages[id]).toBeUndefined();
        expect(lock['node_modules/' + id]).toBeUndefined();
      }
    }
    expect(Object.hasOwn(packages, '@a2ui/react')).toBe(
      ['assistant', 'openui'].includes(feature)
    );
    expect(files.has('src/views/a2ui/index.ts')).toBe(false);
    expect(files.has('src/app/a2ui/page.tsx')).toBe(false);
    expect(files.has('scripts/a2ui-zod.cjs')).toBe(false);
    expect(files.has('src/app/api/live/route.ts')).toBe(feature === 'live');
    for (const path of [
      'src/app/assistant/draft/route.ts',
      'src/app/assistant/draft/route.spec.tsx',
      'src/views/assistant/api/localDraft.ts',
    ])
      expect(files.has(path)).toBe(feature === 'assistant');
    expect(files.get('README.md').includes('KIT_DRAFT_MODEL')).toBe(
      feature === 'assistant'
    );
    expect(files.has('src/app/notices/page.tsx')).toBe(
      template === 'next' && feature === 'board'
    );
    expect(files.has('src/app/notices/index.tsx')).toBe(
      template === 'mobile' && feature === 'board'
    );
    expect(files.has('src/app/api/board.ts')).toBe(feature === 'builder');
    expect(files.has('src/entities/board/model/draft.ts')).toBe(
      feature === 'builder'
    );
    expect(files.has('vendor/core/src/board.ts')).toBe(
      template === 'admin' || feature === 'board'
    );
    expect(manifest.allowScripts?.['@openuidev/lang-core']).toBe(
      feature === 'openui' ? false : undefined
    );
    expect(manifest.scripts['test:mcp']).toBe(
      feature === 'mcp' ? 'tsc -p mcp && node --test mcp/test.ts' : undefined
    );
  },
  30000
);

test('Webpack과 SCSS에서 SDK는 공유하고 선택한 화면만 각각 한 번 노출한다', () => {
  const { files, manifest } = create(
    'next',
    '--style',
    'scss',
    '--ui',
    'none',
    '--bundler',
    'webpack',
    '--assistant',
    '--openui',
    '--live'
  );
  const layout = files.get('src/app/layout.tsx');
  for (const key of ['assistant', 'openui', 'live'])
    expect(layout.split('href="/' + key + '"')).toHaveLength(2);
  expect(layout).not.toContain('/a2ui');
  expect(files.get('next.config.js')).toContain('./scripts/a2ui-zod.cjs');
  expect(files.has('scripts/a2ui-zod.cjs')).toBe(true);
  expect(files.has('src/views/assistant/ui/AssistantView.module.scss')).toBe(
    true
  );
  expect(files.has('src/views/openui/ui/OpenuiView.module.scss')).toBe(true);
  expect(files.has('src/views/live/ui/LivePanel.module.scss')).toBe(true);
  expect(files.has('vendor/core/src/notices.ts')).toBe(true);
  expect(files.has('src/views/notices/index.ts')).toBe(false);
  expect(manifest.dependencies['@a2ui/react']).toBeDefined();
  expect(manifest.dependencies['@a2ui/web_core']).toBeDefined();
}, 30000);

test('편집기와 A2UI를 선택한 Admin은 Vite에서 각 화면에 필요한 묶음을 나눈다', () => {
  const { files } = create('admin', '--a2ui', '--builder', '--ui', 'mui');
  const config = files.get('vite.config.ts');
  for (const key of ['editor-drag', 'editor-text', 'zod', 'mui'])
    expect(config).toContain(
      "name: '" + key + "',\n                entriesAware: true,"
    );
  expect(config).not.toContain('includeDependenciesRecursively: false');
  expect(config).toContain('./scripts/a2ui-zod.cjs');
  expect(files.get('src/app/routes.tsx')).toContain('BoardDraftContext');
}, 30000);

test('비어 있는 소스나 잠금 버전을 가진 기능은 생성하지 않는다', () => {
  const app = {
    template: 'next',
    options: { assistant: true },
    files: new Map(),
    manifest: { dependencies: {}, devDependencies: {} },
  };
  expect(() =>
    applySurfaces({ ...app, asset: () => Buffer.alloc(0) }, {})
  ).toThrow('선택 기능의 파일');
  expect(() =>
    applySurfaces({ ...app, asset: () => Buffer.from('local') }, {})
  ).toThrow('@ag-ui/client');
});

test.each(['catalog/runtime_schema', 'resolution/data-context'])(
  '설치된 SDK의 %s만 Zod 4에 맞추며 파일 형식이 바뀌면 실패한다',
  id => {
    const path = join(
      import.meta.dirname,
      '../../../../node_modules/@a2ui/web_core/src',
      id + '.js'
    );
    const source = readFileSync(path, 'utf8');
    expect(adaptEffects.files.test(path)).toBe(true);
    expect(adaptEffects.files.test(path.replaceAll('/', '\\'))).toBe(true);
    expect(adaptEffects.files.test(path + '.map')).toBe(false);
    expect(adaptEffects.files.test(path.replace('web_core', 'other'))).toBe(
      false
    );
    expect(adaptEffects(source)).not.toContain('z.ZodEffects');
    expect(adaptEffects(source)).toContain(
      "typeof LegacyEffects === 'function'"
    );
    expect(() =>
      adaptEffects(source.replaceAll('z.ZodEffects', 'z.Other'))
    ).toThrow('A2UI와 Zod');
  }
);
