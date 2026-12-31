import { parseArgs } from 'node:util';

import {
  availableWebUi,
  bundlerLabels,
  webStyles,
} from '../../src/options.mjs';

const baseline = 'tailwind/kit';
const samples = { next: 'tailwind/mui', admin: 'css-modules/none' };
const profiles = Object.keys(webStyles).flatMap(style =>
  Object.keys(availableWebUi(style)).map(ui => style + '/' + ui)
);
const engines = ['chromium', 'firefox', 'webkit'];

export const usage = `npm run test:generated -- [--all] [--notices] [--surfaces] [--template next|admin] [--bundler turbopack|webpack] [--profile 스타일/UI] [--browser chromium|firefox|webkit] [--json]
npm run test:generated -- --starter [--bundler turbopack|webpack] [--browser chromium|firefox|webkit] [--json]
기본 검사는 Next의 Material UI와 Admin의 CSS Modules 구성을 기본 UI와 각각 비교합니다.
--starter는 선택 기능 없이 생성한 Next.js 앱의 첫 화면만 검사합니다.
--bundler를 지정하면 Next.js 앱만 같은 번들러로 생성해 비교합니다.
--notices를 지정하면 Next에 공지 화면을 포함해 /a2ui의 크기와 동작을 검사합니다.
--surfaces는 각 앱의 선택 기능을 함께 설치하고 주요 화면까지 검사합니다.
--profile과 --browser는 여러 번 지정할 수 있습니다.
지원하는 조합  ${profiles.join(', ')}`;

function select(items, supported) {
  if (items.some(value => !supported.includes(value))) throw new Error(usage);
  return [...new Set(items)];
}

export function regressionOptions(args) {
  const { values } = parseArgs({
    args,
    options: {
      all: { type: 'boolean' },
      starter: { type: 'boolean' },
      notices: { type: 'boolean' },
      surfaces: { type: 'boolean' },
      profile: { type: 'string', multiple: true },
      template: { type: 'string' },
      bundler: { type: 'string' },
      browser: { type: 'string', multiple: true },
      json: { type: 'boolean' },
    },
  });
  if (values.all && values.profile) throw new Error(usage);
  if (values.notices && values.template === 'admin') throw new Error(usage);
  const { bundler } = values;
  if (bundler !== undefined && !Object.hasOwn(bundlerLabels, bundler))
    throw new Error(usage);
  const build = bundler ? { bundler } : {};
  const browsers = select(values.browser ?? ['chromium'], engines);
  const json = !!values.json;
  if (values.starter) {
    if (
      values.all ||
      values.profile ||
      values.notices ||
      values.surfaces ||
      (values.template !== undefined && values.template !== 'next')
    )
      throw new Error(usage);
    const [style, ui] = baseline.split('/');
    return {
      browsers,
      json,
      projects: [{ template: 'next', style, ui, ...build, starter: true }],
    };
  }
  const templates = bundler ? ['next'] : Object.keys(samples);
  const targets =
    values.template === undefined
      ? templates
      : select([values.template], templates);
  return {
    browsers,
    json,
    projects: targets.flatMap(template => {
      const compare = values.all
        ? profiles
        : (values.profile ?? [samples[template]]);
      return select([baseline, ...compare], profiles).map(name => {
        const [style, ui] = name.split('/');
        const project = { template, style, ui, ...build };
        if (values.surfaces) return { ...project, surfaces: true };
        return template === 'next' && values.notices
          ? { ...project, notices: true }
          : project;
      });
    }),
  };
}

export function createArgs(
  directory,
  { template, style, ui, bundler, notices, surfaces, starter }
) {
  const args = ['create', directory, '--template', template];
  if (bundler) args.push('--bundler', bundler);
  if (starter) return args;
  args.push('--style', style, '--ui', ui, '--a2ui');
  if (surfaces) {
    if (template === 'admin') args.push('--builder', '--mcp');
    else args.push('--board', '--assistant', '--openui', '--live');
  } else if (notices) args.push('--notices');
  return args;
}

export function appName({ template, bundler }) {
  return bundler ? `${template} (${bundlerLabels[bundler]})` : template;
}

function kib(bytes) {
  const value = bytes / 1024;
  return value.toFixed(bytes !== 0 && Math.abs(value) < 0.05 ? 3 : 1);
}

export function report(rows) {
  const bases = new Map();
  const lines = [
    '| 앱 | 브라우저 | 스타일/UI | JS (KiB) | CSS (KiB) | gzip 합계 (KiB) | 기본 대비 (KiB) |',
    '| --- | --- | --- | ---: | ---: | ---: | ---: |',
  ];
  for (const row of rows) {
    const { browser, style, ui, js, css } = row;
    const app = appName(row);
    const key = app + '/' + browser;
    const profile = style + '/' + ui;
    const total = js.gzip + css.gzip;
    if (profile === baseline) bases.set(key, total);
    if (!bases.has(key)) throw new Error(`${key}의 기본 측정값이 없습니다.`);
    const delta = total - bases.get(key);
    const diff =
      profile === baseline ? '기준' : (delta > 0 ? '+' : '') + kib(delta);
    lines.push(
      `| ${app} | ${browser} | ${profile} | ${kib(js.bytes)} | ${kib(css.bytes)} | ${kib(total)} | ${diff} |`
    );
  }
  if (rows.some(row => row.starter))
    lines.unshift('선택 기능 없이 생성한 Starter 첫 화면의 결과입니다.', '');
  else if (rows.some(row => row.surfaces))
    lines.unshift('각 앱의 선택 기능을 모두 포함한 결과입니다.', '');
  else if (rows.some(row => row.notices))
    lines.unshift('Next에 공지 화면을 포함한 결과입니다.', '');
  return lines.join('\n');
}
