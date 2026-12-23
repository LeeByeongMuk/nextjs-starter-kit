#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Windows의 npm/npx는 .cmd 실행을 위해 shell이 필요하다.
const run = (cmd, args) =>
  execFileSync(cmd, args, {
    cwd: ROOT,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

run('npm', ['ci']);

if (process.argv.includes('--skills')) {
  const skills = [
    'vercel-react-best-practices',
    'vercel-composition-patterns',
    'web-design-guidelines',
  ];
  const vercelSkillsRef = '1a2c79d4e6c4a2283dc2c614b6538cbe1ed5ca62';
  run('npx', [
    '-y',
    'skills@1.8.1',
    'add',
    `https://github.com/vercel-labs/agent-skills/tree/${vercelSkillsRef}`,
    ...skills.flatMap(skill => ['--skill', skill]),
    '--agent',
    'codex',
    'claude-code',
    '--yes',
  ]);
  const impeccableRef = 'f2baa414a87d9acf1e21ccf776bfaec0262ad6df';
  run('npx', [
    '-y',
    'skills@1.8.1',
    'add',
    `https://github.com/pbakaus/impeccable/tree/${impeccableRef}/.agents/skills/impeccable`,
    '--skill',
    'impeccable',
    '--agent',
    'codex',
    'claude-code',
    '--yes',
  ]);
}

const playground = resolve(ROOT, 'apps/playground');
const hasLocalEnv = [
  '.env',
  '.env.local',
  '.env.development',
  '.env.development.local',
].some(file => existsSync(resolve(playground, file)));
if (!hasLocalEnv) {
  try {
    writeFileSync(
      resolve(playground, '.env'),
      readFileSync(resolve(ROOT, '.env.example')),
      {
        flag: 'wx',
        mode: 0o600,
      }
    );
    console.log(
      'apps/playground/.env를 만들었습니다. AUTH_SECRET에 새 난수를 설정하세요.'
    );
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
}

console.log('Starter를 실행하려면 npm run dev를 실행하세요.');
console.log('예제 게시판을 바로 열려면 npm run demo를 실행하세요.');
console.log(
  '서버를 따로 실행하기 전에는 AUTH_SECRET과 APP_API_URL을 확인하세요. 자세한 내용은 README.md를 참고하세요.'
);
console.log(
  '두 터미널에서 npm run mock과 npm run dev:playground를 각각 실행하세요.'
);
if (!process.argv.includes('--skills')) {
  console.log('AI 스킬은 선택 사항입니다. npm run setup -- --skills');
}
