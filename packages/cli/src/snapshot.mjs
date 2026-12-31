import { existsSync, readFileSync } from 'node:fs';

export async function getSnapshot(template) {
  const local = new URL('../scripts/assembleTemplate.mjs', import.meta.url);
  if (existsSync(local)) {
    const { assembleTemplate } = await import(local.href);
    return assembleTemplate(template);
  }
  const bundle = JSON.parse(
    readFileSync(new URL('../template.json', import.meta.url), 'utf8')
  );
  if (bundle.format !== 2 || !bundle.templates?.[template])
    throw new Error('패키지에서 요청한 템플릿을 찾을 수 없습니다.');
  return bundle.templates[template];
}
