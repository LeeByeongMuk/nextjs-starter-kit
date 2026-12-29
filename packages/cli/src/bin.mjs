#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';

import { runCreate } from './createProject.mjs';

async function getSnapshot(template) {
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

const args = process.argv.slice(2);
if (
  ['doctor', 'preset', 'add', 'adopt'].includes(args[0]) ||
  (args[0] === 'create' && args.includes('--json'))
) {
  try {
    const { runProjectTool } = await import('./projectTools.mjs');
    const { lines, ok } = await runProjectTool(args, getSnapshot);
    process.stdout.write(lines.join('\n') + '\n');
    if (!ok) process.exitCode = 1;
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
} else {
  await runCreate(args, getSnapshot);
}
