import { readFileSync, unlinkSync } from 'node:fs';

const file = new URL('../template.json', import.meta.url);
if (process.env.npm_command === 'pack') {
  const snapshot = JSON.parse(readFileSync(file, 'utf8'));
  if (snapshot.format === 1 && snapshot.files) unlinkSync(file);
}
