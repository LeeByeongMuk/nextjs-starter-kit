import { closeSync, openSync, unlinkSync, writeFileSync } from 'node:fs';

import { assembleTemplate } from './assembleTemplate.mjs';

const file = new URL('../template.json', import.meta.url);
const snapshot = assembleTemplate();
const descriptor = openSync(file, 'wx');
try {
  try {
    writeFileSync(descriptor, JSON.stringify(snapshot));
  } finally {
    closeSync(descriptor);
  }
} catch (error) {
  unlinkSync(file);
  throw error;
}
