import { basename } from 'node:path';

function importStyles(source, file) {
  const line = `import styles from './${file}';\n`;
  const imports = [...source.matchAll(/^import [^;]+;\n/gm)];
  const next = imports.find(([statement]) => {
    const name = statement.match(/ from '\.\/(.+)'/);
    return name && file.localeCompare(name[1], 'en') < 0;
  });
  if (next) return source.replace(next[0], line + next[0]);
  const previous = imports.at(-1)?.[0];
  if (!previous) return line + '\n' + source;
  const separator = previous.includes(" from '.") ? '' : '\n';
  return source.replace(previous, previous + separator + line);
}

function fits(line) {
  return line.replace(/[가-힣]/g, 'xx').length <= 80;
}

// 설치 전에도 CLI가 동작해야 하므로 모듈 참조로 바뀐 단순 태그만 줄바꿈을 조정한다.
function formatTags(source) {
  return source
    .replace(/([:=])\n +(?=styles\.)/g, '$1 ')
    .replace(
      /^( *)<(\w+)\n((?:\1  [^<>\n]+\n)+)\1(\/?>)$/gm,
      (block, indent, tag, props, end) => {
        if (
          !props.includes('className={styles.') &&
          !props.includes('className={`${styles.')
        )
          return block;
        const line =
          indent +
          '<' +
          tag +
          ' ' +
          props.trim().replace(/\n +/g, ' ') +
          (end === '>' ? '>' : ' />');
        return fits(line) ? line : block;
      }
    )
    .replace(/return \(\n    (<input [^\n]+ \/>)\n  \);/, 'return $1;')
    .replace(
      /^( *)(<(\w+) className=\{styles\.\w+\}>)\s*([^<>\n]+?)\s*(<\/\3>)$/gm,
      (_, indent, opening, _tag, content, closing) => {
        const line = indent + opening + content + closing;
        return fits(line)
          ? line
          : `${indent}${opening}\n${indent}  ${content}\n${indent}${closing}`;
      }
    );
}

function bindStyles(source, bindings, path) {
  for (const [key, tokens] of Object.entries(bindings)) {
    const ref = `styles.${key}`;
    const updated = source
      .replaceAll(`className="${tokens}"`, `className={${ref}}`)
      .replaceAll(`'${tokens}'`, ref)
      .replaceAll('`' + tokens + ' $', '`${' + ref + '} $');
    if (source === updated)
      throw new Error(`스타일을 연결할 수 없습니다: ${path} (${key})`);
    source = updated;
  }
  return formatTags(
    source.replace(
      '레이어 밖이라 유틸리티보다 우선하므로 포커스 표시는 !로 지정한다.',
      '기본 포커스를 덮으므로 모듈에서 우선순위를 높인다.'
    )
  );
}

function asSass(bytes) {
  const variables = [];
  const breakpoints = {
    '40rem': 'small',
    '48rem': 'medium',
    '64rem': 'large',
    '80rem': 'wide',
  };
  const source = bytes
    .toString()
    .replace(/(@media \(.*?width(?: < |: ))(\d+rem)\)/g, (_, rule, width) => {
      const name = '$' + breakpoints[width];
      const variable = `${name}: ${width};`;
      if (!variables.includes(variable)) variables.push(variable);
      return `${rule}${name})`;
    });
  if (!variables.length) return bytes;
  return Buffer.from(variables.join('\n') + '\n\n' + source);
}

export function addModules(group, files, asset, extension) {
  const bindings = JSON.parse(asset(`styles/${group}/bindings.json`));
  const directory = group === 'ui' ? 'vendor/ui/src' : 'src';
  for (const [name, selectors] of Object.entries(bindings)) {
    const path = `${directory}/${name}`;
    const source = files.get(path + '.tsx').toString();
    const bound = bindStyles(source, selectors, path);
    const suffix = `.module.${extension}`;
    const result = importStyles(bound, basename(name) + suffix);
    const css = asset(`styles/${group}/${basename(name)}.module.css`);
    files.set(path + '.tsx', Buffer.from(result));
    files.set(path + suffix, extension === 'scss' ? asSass(css) : css);
  }
}

function updateGuides(files, asset, extension) {
  const label = extension === 'scss' ? 'SCSS Modules' : 'CSS Modules';
  const guide = asset('styles/styling.md')
    .toString()
    .replaceAll('{{style}}', label)
    .replaceAll('{{extension}}', extension);
  files.set('.agents/rules/code-style/styling.md', Buffer.from(guide));
  for (const path of [
    'README.md',
    'AGENTS.md',
    '.agents/rules/code-style/code-conventions.md',
    '.agents/rules/infra/library-decisions.md',
  ]) {
    const content = files
      .get(path)
      .toString()
      .replace('Tailwind/PostCSS 플러그인, ', '')
      .replace(/Tailwind (?:CSS(?: 4)?|v4)/g, label)
      .replace('유틸리티 조합', '클래스 조합')
      .replace('토큰 유틸리티를', '토큰과 모듈 스타일을')
      .replace(
        /주입된 규칙은 캐스케이드 레이어 밖이라 .+/,
        '알림의 포커스 표시에는 주입된 스타일보다 우선하는 `!important`를 적용한다'
      )
      .replace(
        '유틸리티 클래스 전용 스타일 원칙',
        '컴포넌트별 스타일 모듈 원칙'
      )
      .replace(
        '## 실행\n',
        `컴포넌트 옆의 \`.module.${extension}\` 파일에서 ${label}로 스타일을 수정하세요. 테마 색상과 접근성 규칙은 [스타일 가이드](.agents/rules/code-style/styling.md)에서 확인하세요.\n\n## 실행\n`
      );
    files.set(path, Buffer.from(content));
  }
}

/** 독립 앱과 로컬 UI 패키지에 선택한 스타일 모듈을 연결한다. */
export function applyStyles({ template, options, files, manifest, asset }) {
  if (options.style === 'tailwind' || template === 'mobile') return;
  for (const name of [
    'tailwindcss',
    '@tailwindcss/forms',
    '@tailwindcss/postcss',
    'postcss',
  ]) {
    delete manifest.devDependencies[name];
  }
  files.delete('postcss.config.js');
  const extension = options.style === 'scss' ? 'scss' : 'css';
  if (extension === 'scss') manifest.devDependencies.sass = '1.109.0';
  for (const group of ['ui', template]) {
    addModules(group, files, asset, extension);
  }
  if (files.has('src/views/notices/ui/Notices.tsx'))
    addModules('notices', files, asset, extension);
  for (const key of ['board', 'builder', 'live']) {
    if (options[key]) addModules(key, files, asset, extension);
  }
  files.set('vendor/ui/src/styles.css', asset('styles/ui/base.css'));
  files.set('src/styles/globals.css', asset(`styles/${template}/globals.css`));
  if (template === 'admin') {
    const config = files
      .get('jest.config.mjs')
      .toString()
      .replace(
        'moduleNameMapper: {',
        () =>
          "moduleNameMapper: {\n    '\\\\.module\\\\.(css|scss)$': '<rootDir>/jest.styles.js',"
      );
    files.set('jest.config.mjs', Buffer.from(config));
    files.set('jest.styles.js', asset('styles/admin/jest.styles.js'));
  }
  updateGuides(files, asset, extension);
}
