import { parseOptions } from '../../src/options.mjs';
import { createArgs, regressionOptions, report } from './profiles.mjs';

test('기본 비교에는 앱마다 기준이 하나 있고 전체 검사에는 지원하는 조합만 한 번씩 들어간다', () => {
  const defaults = regressionOptions([]);
  expect(defaults.browsers).toEqual(['chromium']);
  expect(defaults.projects).toEqual([
    { template: 'next', style: 'tailwind', ui: 'kit' },
    { template: 'next', style: 'tailwind', ui: 'mui' },
    { template: 'admin', style: 'tailwind', ui: 'kit' },
    { template: 'admin', style: 'css-modules', ui: 'none' },
  ]);
  const { projects } = regressionOptions(['--all']);
  expect(new Set(projects.map(project => JSON.stringify(project))).size).toBe(
    20
  );
  for (const { style, ui } of projects) {
    if (style !== 'tailwind') expect(['kit', 'none']).toContain(ui);
  }
});

test('Starter는 선택 기능 없는 Next 한 개의 첫 화면을 브라우저별로 측정한다', () => {
  const project = {
    template: 'next',
    style: 'tailwind',
    ui: 'kit',
    starter: true,
  };
  expect(regressionOptions(['--starter'])).toEqual({
    projects: [project],
    browsers: ['chromium'],
    json: false,
  });
  expect(createArgs('app', project)).toEqual([
    'create',
    'app',
    '--template',
    'next',
  ]);
  expect(
    regressionOptions([
      '--starter',
      '--template',
      'next',
      '--browser',
      'webkit',
      '--json',
    ])
  ).toEqual({
    projects: [project],
    browsers: ['webkit'],
    json: true,
  });
  const row = entry('next', 'chromium', 'kit', 100, 5);
  expect(report([{ ...row, starter: true }])).toContain('Starter 첫 화면');
  expect(report([row])).not.toContain('Starter 첫 화면');
});

test('공지 선택은 Next에만 적용하고 비교할 모든 스타일에 같은 조건을 사용한다', () => {
  const { projects } = regressionOptions(['--all', '--notices']);
  const next = projects.filter(project => project.template === 'next');
  const admin = projects.filter(project => project.template === 'admin');
  expect(next).toHaveLength(10);
  expect(next.every(project => project.notices === true)).toBe(true);
  expect(admin).toEqual(
    regressionOptions(['--all', '--template', 'admin']).projects
  );
  expect(createArgs('app', next[0])).toContain('--notices');
  expect(createArgs('app', admin[0])).not.toContain('--notices');
  const row = entry('next', 'chromium', 'kit', 90, 10);
  expect(report([{ ...row, notices: true }])).toContain('공지 화면');
  expect(report([row])).not.toContain('공지 화면');
});

test('전체 기능을 고르면 모든 비교 프로필에서 화면 검증을 켜고 보고서에 알린다', () => {
  const { projects } = regressionOptions(['--surfaces', '--all']);
  expect(projects).toHaveLength(20);
  expect(projects.every(project => project.surfaces)).toBe(true);
  const admin = projects.find(project => project.template === 'admin');
  expect(
    parseOptions(createArgs('app', admin).slice(2), 'app').options
  ).toMatchObject({
    a2ui: true,
    builder: true,
    mcp: true,
  });
  expect(
    regressionOptions(['--all']).projects.some(project => project.surfaces)
  ).toBe(false);
  const row = entry('admin', 'chromium', 'kit', 100, 10);
  expect(report([{ ...row, surfaces: true }])).toContain('선택 기능');
});

test('프로필과 브라우저를 고르면 해당 앱의 기본 구성을 한 번만 비교한다', () => {
  const result = regressionOptions([
    '--template',
    'next',
    '--browser',
    'firefox',
    '--browser',
    'webkit',
    '--profile',
    'scss/none',
    '--profile',
    'tailwind/kit',
    '--profile',
    'scss/none',
    '--json',
  ]);
  expect(result).toEqual({
    browsers: ['firefox', 'webkit'],
    json: true,
    projects: [
      { template: 'next', style: 'tailwind', ui: 'kit' },
      { template: 'next', style: 'scss', ui: 'none' },
    ],
  });
});

test('Webpack을 고르면 비교 대상과 기준 앱 모두 같은 번들러로 생성한다', () => {
  const { projects } = regressionOptions([
    '--bundler',
    'webpack',
    '--profile',
    'scss/none',
    '--surfaces',
  ]);
  expect(projects).toEqual([
    {
      template: 'next',
      style: 'tailwind',
      ui: 'kit',
      bundler: 'webpack',
      surfaces: true,
    },
    {
      template: 'next',
      style: 'scss',
      ui: 'none',
      bundler: 'webpack',
      surfaces: true,
    },
  ]);
  const args = createArgs('app', projects[1]);
  expect(parseOptions(args.slice(2), 'app').options).toMatchObject({
    bundler: 'webpack',
    style: 'scss',
    ui: 'none',
    a2ui: true,
    board: true,
    notices: true,
    assistant: true,
    openui: true,
    live: true,
  });
  const base = entry('next', 'chromium', 'kit', 100, 5);
  const other = entry('next', 'chromium', 'none', 110, 7);
  const rows = [base, other].map((row, i) => ({ ...row, ...projects[i] }));
  expect(report(rows)).toContain('next (Webpack) | chromium | scss/none');
  expect(() => report([base, rows[1]])).toThrow('기본 측정값');
});

test.each(['turbopack', 'webpack'])(
  'Starter의 번들러를 %s로 지정해도 선택 기능은 켜지지 않는다',
  bundler => {
    const { projects } = regressionOptions(['--starter', '--bundler', bundler]);
    expect(projects).toEqual([
      {
        template: 'next',
        style: 'tailwind',
        ui: 'kit',
        bundler,
        starter: true,
      },
    ]);
    expect(createArgs('app', projects[0])).toEqual([
      'create',
      'app',
      '--template',
      'next',
      '--bundler',
      bundler,
    ]);
  }
);

test.each([
  ['--bundler', 'vite'],
  ['--bundler', 'constructor'],
  ['--bundler', 'webpack', '--template', 'admin'],
  ['--starter', '--template', 'admin'],
  ['--starter', '--all'],
  ['--starter', '--profile', 'tailwind/mui'],
  ['--starter', '--notices'],
  ['--starter', '--surfaces'],
  ['--browser', 'safari'],
  ['--template', 'mobile'],
  ['--template', 'admin', '--notices'],
  ['--profile', 'scss/mui'],
  ['--profile', '../../app'],
  ['--all', '--profile', 'tailwind/kit'],
  ['--output', 'here'],
])('지원하지 않는 인자를 실행 전에 거부한다 (%s)', (...args) => {
  expect(() => regressionOptions(args)).toThrow();
});

function entry(template, browser, ui, js, css) {
  const size = value => ({ bytes: value * 2048, gzip: value * 1024, count: 1 });
  return {
    template,
    browser,
    ui,
    style: 'tailwind',
    js: size(js),
    css: size(css),
  };
}

test('각 앱과 브라우저의 기준별로 파일별 gzip 합계의 증감을 계산한다', () => {
  const rows = [
    entry('next', 'chromium', 'kit', 100, 5),
    entry('next', 'webkit', 'kit', 99, 4),
    entry('admin', 'chromium', 'kit', 90, 10),
    entry('next', 'chromium', 'antd', 115, 3),
    entry('next', 'webkit', 'antd', 115, 2),
    entry('admin', 'chromium', 'none', 75, 4),
  ];
  const output = report(rows);
  expect(output).toContain(
    'next | chromium | tailwind/kit | 200.0 | 10.0 | 105.0 | 기준'
  );
  expect(output).toContain(
    'next | chromium | tailwind/antd | 230.0 | 6.0 | 118.0 | +13.0'
  );
  expect(output).toContain(
    'next | webkit | tailwind/antd | 230.0 | 4.0 | 117.0 | +14.0'
  );
  expect(output).toContain(
    'admin | chromium | tailwind/none | 150.0 | 8.0 | 79.0 | -21.0'
  );
  expect(() => report([rows.at(-1)])).toThrow('기본 측정값');
});

test.each([
  [-22, '-0.021'],
  [0, '0.0'],
  [1, '+0.001'],
])(
  'gzip 크기 차이가 %i바이트일 때 작은 변화와 동일한 크기를 구분한다',
  (delta, expected) => {
    const base = entry('next', 'chromium', 'kit', 100, 5);
    const other = entry('next', 'chromium', 'none', 100, 5);
    other.js.gzip += delta;
    expect(report([base, other])).toContain(`| ${expected} |`);
  }
);
