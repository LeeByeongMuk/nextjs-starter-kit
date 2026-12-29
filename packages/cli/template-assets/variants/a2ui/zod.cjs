/** Zod 4에서 사라진 효과 래퍼는 실제 생성자가 있을 때만 처리한다. */
function adaptEffects(source) {
  const guarded = source
    .replace(
      "import { z } from 'zod';",
      "$&\nconst LegacyEffects = Reflect.get(z, 'ZodEffects');"
    )
    .replace(
      'current instanceof z.ZodEffects',
      "(typeof LegacyEffects === 'function' && current instanceof LegacyEffects)"
    )
    .replace(
      'while (inner instanceof z.ZodEffects)',
      "while (typeof LegacyEffects === 'function' && inner instanceof LegacyEffects)"
    )
    .replace('new z.ZodEffects({', 'new LegacyEffects({');
  if (
    !guarded.includes('const LegacyEffects =') ||
    !guarded.includes('instanceof LegacyEffects') ||
    guarded.includes('z.ZodEffects')
  ) {
    throw new Error('A2UI와 Zod 호환 처리를 확인하세요.');
  }
  return guarded;
}

adaptEffects.files =
  /[\\/]@a2ui[\\/]web_core[\\/]src[\\/](?:catalog[\\/]runtime_schema|resolution[\\/]data-context)\.js$/;

module.exports = adaptEffects;
