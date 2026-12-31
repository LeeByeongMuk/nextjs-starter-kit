#!/usr/bin/env node
import { runCreate } from './createProject.mjs';
import { getSnapshot } from './snapshot.mjs';

const args = process.argv.slice(2);
if (['doctor', 'preset', 'add', 'adopt'].includes(args[0])) {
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
