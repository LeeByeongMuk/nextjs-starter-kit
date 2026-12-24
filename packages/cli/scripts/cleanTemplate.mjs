import { assembleTemplate } from './assembleTemplate.mjs';
import { cleanTemplate } from './templateFile.mjs';

if (process.env.npm_command === 'pack') cleanTemplate(assembleTemplate());
