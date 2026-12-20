#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';

import { runCreate } from './createProject.mjs';

await runCreate(process.argv.slice(2), async () => {
  const local = new URL('../scripts/assembleTemplate.mjs', import.meta.url);
  if (existsSync(local)) {
    const { assembleTemplate } = await import(local.href);
    return assembleTemplate();
  }
  return JSON.parse(
    readFileSync(new URL('../template.json', import.meta.url), 'utf8')
  );
});
