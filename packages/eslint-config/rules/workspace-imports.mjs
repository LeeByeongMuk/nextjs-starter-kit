import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';

import {
  hasAliasTraversal,
  importSources,
  isFsdAlias,
} from './import-sources.mjs';

const contains = (root, path) => {
  const local = relative(root, path);
  return (
    local === '' || (!isAbsolute(local) && !local.split(sep).includes('..'))
  );
};

/** 앱 간 참조와 패키지의 앱 참조, 패키지의 비공개 경로 접근을 막는다. */
const rule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      appImport: '다른 앱을 import 할 수 없습니다.',
      appAlias: '패키지에서 앱의 경로 별칭을 사용할 수 없습니다.',
      aliasTraversal:
        'FSD 경로 별칭에는 . 또는 .. 세그먼트를 사용할 수 없습니다.',
      publicApi: '패키지를 참조할 때는 package.json에 공개된 API를 사용하세요.',
      platform: '현재 플랫폼에서 사용할 수 없는 모듈입니다: {{source}}',
    },
  },
  create(context) {
    const { root, units, unsupportedImports } =
      context.settings['workspace/imports'];
    const filename = context.physicalFilename;
    const from = units.find(unit => contains(unit.directory, filename));

    const findPath = path =>
      units.find(
        unit =>
          contains(unit.directory, path) ||
          contains(resolve(root, 'node_modules', unit.name), path)
      );

    return importSources((node, source) => {
      if (
        unsupportedImports.some(
          name => source === name || source.startsWith(`${name}/`)
        )
      ) {
        context.report({ node, messageId: 'platform', data: { source } });
        return;
      }
      if (from?.kind === 'package' && isFsdAlias(source)) {
        context.report({ node, messageId: 'appAlias' });
        return;
      }
      if (hasAliasTraversal(source)) {
        context.report({ node, messageId: 'aliasTraversal' });
        return;
      }

      const importedUnit = units.find(
        unit =>
          !unit.isRoot &&
          (source === unit.name || source.startsWith(`${unit.name}/`))
      );
      if (importedUnit) {
        if (importedUnit.kind === 'app') {
          context.report({ node, messageId: 'appImport' });
          return;
        }
        const suffix = source.slice(importedUnit.name.length);
        if (!importedUnit.exports.includes(`.${suffix}`)) {
          context.report({ node, messageId: 'publicApi' });
        }
        return;
      }

      const path =
        /^\.{1,2}(\/|$)/.test(source) || isAbsolute(source)
          ? resolve(dirname(filename), source)
          : /^(apps|packages|vendor)\//.test(source)
            ? resolve(root, source)
            : undefined;
      if (!path) return;

      const target = findPath(path);
      if (!target || target === from) return;
      context.report({
        node,
        messageId: target.kind === 'app' ? 'appImport' : 'publicApi',
      });
    });
  },
};

const plugin = { rules: { imports: rule } };

export default plugin;
