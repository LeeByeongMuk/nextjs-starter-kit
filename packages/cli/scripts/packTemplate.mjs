import { closeSync, openSync, unlinkSync, writeFileSync } from 'node:fs';

import { assembleTemplate } from './assembleTemplate.mjs';

const file = new URL('../template.json', import.meta.url);
const snapshot = assembleTemplate();
// 이전 패키징이 실패하면 파일이 남으므로 새로 조립한 템플릿으로 덮어쓴다.
const descriptor = openSync(file, 'w');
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
