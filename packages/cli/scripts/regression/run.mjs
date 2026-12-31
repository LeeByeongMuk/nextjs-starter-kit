import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { chromium, firefox, webkit } from 'playwright';

import { createProject, parseCreateArgs } from '../../src/createProject.mjs';
import { npmCommand } from '../../src/environment.mjs';
import { assembleTemplate } from '../assembleTemplate.mjs';
import { verifyInteractions, verifyStarterHome } from './interactions.mjs';
import { preview, restrictRequests } from './preview.mjs';
import { regressionOptions, report, usage } from './profiles.mjs';
import { measureInitial } from './size.mjs';
import { verifyGeneratedSurfaces } from './surfaces.mjs';

const engines = { chromium, firefox, webkit };
const screens = [
  [1280, 'light'],
  [320, 'light'],
  [390, 'dark'],
];

function prepare(
  directory,
  { template, style, ui, notices, surfaces, starter },
  snapshot
) {
  const extras =
    template === 'admin'
      ? ['--builder', '--mcp']
      : ['--board', '--assistant', '--openui', '--live'];
  const command = ['create', directory, '--template', template];
  if (!starter)
    command.push(
      '--style',
      style,
      '--ui',
      ui,
      '--a2ui',
      ...(surfaces ? extras : notices ? ['--notices'] : [])
    );
  createProject(parseCreateArgs(command), snapshot);
  for (const action of [
    ['ci', '--prefer-offline', '--no-fund'],
    ['audit'],
    ['run', 'build'],
  ]) {
    const [program, args, options] = npmCommand(
      [...action, '--prefix', '.', '--workspaces=false'],
      directory
    );
    execFileSync(program, args, { ...options, stdio: ['ignore', 2, 2] });
  }
}

async function visit(engine, url, project, width, colorScheme) {
  const page = await engine.newPage({
    viewport: { width, height: 840 },
    colorScheme,
    serviceWorkers: 'block',
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  try {
    if (project.starter) await restrictRequests(page, url, errors, project);
    let size;
    if (width === screens[0][0])
      size = await measureInitial(
        page,
        url,
        project.starter ? '#project-name' : undefined
      );
    else {
      const response = await page.goto(url);
      if (!response?.ok()) throw new Error(`화면 응답 ${response?.status()}`);
    }
    if (project.starter) await verifyStarterHome(page);
    else await verifyInteractions(page, project.template);
    if (errors.length) throw new Error(errors.join('\n'));
    return size;
  } catch (error) {
    throw new Error(`${width}px ${colorScheme} · ${error.message}`, {
      cause: error,
    });
  } finally {
    await page.close();
  }
}

async function inspect(url, project, browser) {
  const engine = await engines[browser].launch();
  try {
    const result = { ...project, browser };
    for (const [width, colorScheme] of screens) {
      const size = await visit(engine, url, project, width, colorScheme);
      if (size) Object.assign(result, size);
    }
    if (project.surfaces)
      await verifyGeneratedSurfaces(engine, url, project.template);
    return result;
  } finally {
    await engine.close();
  }
}

async function run({ projects, browsers, json }) {
  const snapshots = new Map();
  const rows = [];
  const failures = [];
  for (const project of projects) {
    const { template, style, ui } = project;
    if (!snapshots.has(template))
      snapshots.set(template, assembleTemplate(template));
    const work = mkdtempSync(join(tmpdir(), 'kit-browser-'));
    const directory = join(work, 'preview-app');
    const label = project.starter ? 'Starter' : `${template} ${style}/${ui}`;
    try {
      process.stderr.write(`\n${label} 앱 설치와 빌드\n`);
      prepare(directory, project, snapshots.get(template));
      await preview(
        directory,
        template,
        async url => {
          for (const browser of browsers) {
            process.stderr.write(`${label} · ${browser}\n`);
            try {
              const row = await inspect(url, project, browser);
              rows.push(row);
              process.stderr.write(
                `${label} · ${browser} 통과 (gzip ${row.js.gzip + row.css.gzip} B)\n`
              );
            } catch (error) {
              failures.push(
                new Error(`${label} · ${browser} · ${error.message}`, {
                  cause: error,
                })
              );
            }
          }
        },
        {
          path: project.starter ? '/' : '/a2ui',
          env: {
            APP_API_URL: undefined,
            LIVE_NOTIFICATIONS: project.starter ? undefined : 'true',
            LIVE_PREFERENCES: project.starter ? undefined : 'true',
          },
        }
      );
    } catch (error) {
      failures.push(new Error(`${label} · ${error.message}`, { cause: error }));
    } finally {
      rmSync(work, { recursive: true, force: true, maxRetries: 3 });
    }
  }
  if (failures.length)
    throw new AggregateError(failures, '생성 앱 회귀 검사가 실패했습니다.');
  process.stdout.write(
    (json ? JSON.stringify(rows, null, 2) : report(rows)) + '\n'
  );
}

process.env.NEXT_TELEMETRY_DISABLED = '1';
const args = process.argv.slice(2);
if (args.includes('--help')) process.stdout.write(usage + '\n');
else await run(regressionOptions(args));
