const fsdAliasPattern =
  /^@(app|views|widgets|features|entities|shared|styles|public)\//;

/** 앱 내부 경로 별칭인지 확인한다. */
export const isFsdAlias = source => fsdAliasPattern.test(source);

/** 별칭이 원래 매핑된 경계를 우회하는 경로 세그먼트를 차단한다. */
export const hasAliasTraversal = source =>
  isFsdAlias(source) &&
  source.split(/[\\/]/).some(segment => segment === '.' || segment === '..');

/** 정적인 import, re-export, require 및 테스트 모킹 경로를 검사한다. */
export function importSources(inspect) {
  const check = node => {
    const literal = node?.type === 'TSLiteralType' ? node.literal : node;
    const value =
      literal?.type === 'TemplateLiteral' && !literal.expressions.length
        ? literal.quasis[0].value.cooked
        : literal?.value;
    if (typeof value === 'string') inspect(node, value);
  };

  return {
    ImportDeclaration: node => check(node.source),
    ExportNamedDeclaration: node => check(node.source),
    ExportAllDeclaration: node => check(node.source),
    ImportExpression: node => check(node.source),
    TSImportType: node => check(node.source ?? node.argument),
    TSExternalModuleReference: node => check(node.expression),
    CallExpression: node => {
      const { callee } = node;
      const isRequire =
        callee.type === 'Identifier' && callee.name === 'require';
      const isJestCall =
        callee.type === 'MemberExpression' &&
        callee.object.type === 'Identifier' &&
        callee.object.name === 'jest';
      if (isRequire || isJestCall) check(node.arguments[0]);
    },
  };
}
