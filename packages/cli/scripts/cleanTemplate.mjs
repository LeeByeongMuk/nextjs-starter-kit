import { cleanTemplate } from './templateFile.mjs';

if (process.env.npm_command === 'pack') cleanTemplate();
