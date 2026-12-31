#!/usr/bin/env node
import { runCreate } from './createProject.mjs';
import { getSnapshot } from './snapshot.mjs';

await runCreate(
  ['create', ...process.argv.slice(2)],
  getSnapshot,
  'npm create --offline frontend-kit-preview --'
);
