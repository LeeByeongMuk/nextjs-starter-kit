import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

type Format = 'bold' | 'italic' | 'code' | 'heading' | 'list' | 'quote';

const markers = {
  bold: '**',
  italic: '*',
  code: '`',
  heading: '## ',
  list: '- ',
  quote: '> ',
};

function hasCodeBoundary(
  value: string,
  from: number,
  to: number,
  pad: string,
  closed: boolean
) {
  const start = value.lastIndexOf('\n', from - 1) + 1;
  const end = value.indexOf('\n', to);
  const lines = value.slice(start, end < 0 ? undefined : end);
  if (
    /^(?:[ \t>]|(?:[-+*]|\d{1,9}[.)])[ \t])*`{3,}[^`\n]*$/m.test(lines) &&
    value.trim().includes('\n')
  )
    return true;

  if (closed) return false;

  // 선택에 한쪽 구분자가 포함될 수 있어 양쪽에 붙은 백틱까지 함께 본다.
  const space = pad && value[from - 1] === pad && value[to] === pad ? 1 : 0;
  let left = from - space;
  let right = to + space;
  if (value[left - 1] !== '`' && value[right] !== '`') return false;
  while (value[left] === '`') left++;
  while (value[right - 1] === '`') right--;
  const closing = value.slice(right).match(/^`+/)?.[0];
  if (left >= right || !closing) return false;
  return (
    value.endsWith(closing, left) &&
    value[left - closing.length - 1] !== '`' &&
    !value.slice(left, right).match(/`+/g)?.includes(closing)
  );
}

function scanTicks(paragraph: string) {
  const source = paragraph.replaceAll('\\\\', '  ');
  const runs = Array.from(source.matchAll(/`+/g));
  const widths = runs.map(run => run[0].length);
  const unpaired = new Set<number>();
  let adjacent = 0;
  for (let i = 0; i < runs.length; i++) {
    // 코드 밖에서만 역슬래시가 다음 백틱을 이스케이프한다.
    const width = widths[i] - Number(source[runs[i].index - 1] === '\\');
    if (width === 0) continue;
    const end = widths.indexOf(width, i + 1);
    if (end !== -1) {
      i = end;
    } else if (i === runs.length - 1 && source.endsWith('`')) {
      adjacent = width;
    } else unpaired.add(width);
  }
  return { adjacent, unpaired };
}

interface MarkdownNode {
  type: string;
  value?: string;
  position?: { start: { offset?: number }; end: { offset?: number } };
  children?: MarkdownNode[];
}

function inspectMarkdown(
  value: string,
  visit: (node: MarkdownNode, start: number, end: number) => void
) {
  function walk(node: MarkdownNode) {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start !== undefined && end !== undefined) visit(node, start, end);
    node.children?.forEach(walk);
  }
  // 간격이 좁은 목록은 HTML 변환에서 문단이 사라지므로 변환 전에 위치를 읽는다.
  Markdown({
    children: value,
    remarkPlugins: [
      remarkGfm,
      () => (tree: MarkdownNode) => {
        walk(tree);
        return { type: 'root', children: [] };
      },
    ],
  });
}

function imageLabelEnd(value: string, start: number, end: number) {
  const link = value.slice(start + 1, end);
  if (!link.includes('`')) return end;

  // 이미지에는 자식 노드가 없으므로 해당 구간만 링크로 읽어 설명의 끝을 구한다.
  let labelEnd = end;
  inspectMarkdown(link, (node, offset) => {
    if (node.type === 'link' && offset === 0)
      labelEnd = start + 1 + (node.children?.at(-1)?.position?.end.offset ?? 0);
  });
  return labelEnd;
}

function codeContext(value: string, from: number, to: number) {
  const paragraph = value.slice(0, from).split('');
  let offset: number | undefined;
  let inside = false;
  let opens = false;
  let closed = false;

  function overlapsCodeBlock(node: MarkdownNode, start: number, end: number) {
    // 본문 없이 단독으로 입력한 표식은 그 자체를 인라인 코드로 감쌀 수 있다.
    return (
      node.type === 'code' &&
      start < to &&
      from < end &&
      (!!node.value || value.slice(start, end).includes('\n'))
    );
  }

  function findBlock(node: MarkdownNode, start: number, end: number) {
    if (
      start <= from &&
      from < end &&
      ['paragraph', 'heading', 'tableCell'].includes(node.type)
    )
      offset = start;
  }

  if (/`|~~~| {4}|\t/.test(value)) {
    inspectMarkdown(value, (node, start, end) => {
      findBlock(node, start, end);
      inside ||= overlapsCodeBlock(node, start, end);
      if (node.type === 'inlineCode') {
        inside ||= start < from && to < end;
        opens ||= start === to;
        closed ||= end === from;
      }
      if (end <= from && node.type === 'link')
        paragraph.fill(
          ' ',
          node.children?.at(-1)?.position?.end.offset ?? start,
          end
        );
      if (end <= from && node.type === 'image')
        paragraph.fill(' ', imageLabelEnd(value, start, end), end);
      if (end <= from && node.type === 'html') paragraph.fill(' ', start, end);
    });
    // 제목·인용 등의 표식까지 감싸면 앞 문단이 이어질 수 있다.
    if (from > 0 && (offset === undefined || offset === from))
      inspectMarkdown(
        value.slice(0, from) + '`x`' + value.slice(to),
        findBlock
      );
  }
  return {
    ...scanTicks(paragraph.slice(offset).join('')),
    inside,
    opens,
    closed,
  };
}

function codeDelimiter(
  runs: ReadonlySet<string>,
  adjacent: number,
  unpaired: ReadonlySet<number>
) {
  let length = Math.max(1, adjacent);
  for (const ticks of runs) length = Math.max(length, ticks.length + 1);
  while (unpaired.has(length)) length++;
  return '`'.repeat(length);
}

/** 인라인 서식은 선택한 텍스트에, 블록 서식은 선택 범위가 걸친 줄에 적용한다. */
export function formatSelection(textarea: HTMLTextAreaElement, format: Format) {
  const { selectionStart: start, selectionEnd: end, value } = textarea;
  const marker = markers[format];
  if (['bold', 'italic', 'code'].includes(format)) {
    const range = value.slice(start, end);
    let selected = range.trim();
    const from = start + range.indexOf(selected);
    const to = from + selected.length;
    const pad = format === 'code' && /^`|`$/.test(selected) ? ' ' : '';
    let delimiter = marker;
    let left = from;
    let right = to;
    let before = '';
    let after = '';
    if (format === 'code') {
      const context = codeContext(value, from, to);
      if (
        hasCodeBoundary(value, from, to, pad, context.closed) ||
        context.inside
      )
        return;
      const runs = new Set(selected.match(/`+/g));
      left -= context.adjacent;
      // 서로 다른 코드의 경계가 한 묶음의 백틱으로 합쳐지지 않게 한다.
      if (context.closed) before = ' ';
      if (context.opens) after = ' ';
      else while (value[right] === marker) right++;
      const adjacent = Math.max(from - left, right - to);
      const prefix = value.slice(value.lastIndexOf('\n', left - 1) + 1, left);
      delimiter = codeDelimiter(runs, adjacent, context.unpaired);
      if (delimiter.length >= 3 && /^[^`\n]*\n/.test(selected)) {
        if (/^(?:[ \t>]|(?:[-+*]|\d{1,9}[.)])[ \t])*$/.test(prefix)) {
          const short = ['`', '``'].filter(
            tick => tick.length >= adjacent && !runs.has(tick)
          );
          const safe = short.find(tick => !context.unpaired.has(tick.length));
          if (safe) delimiter = safe;
          else if (short.length) return;
          else {
            // 인용 도구가 선택 시작점 앞에 남긴 깊이만큼만 다음 줄에서 제외한다.
            const quote = prefix.match(/^(?:> )+/)?.[0];
            if (quote) selected = selected.replaceAll('\n' + quote, ' ');
            selected = selected.replaceAll('\n', ' ');
          }
        }
      }
    }
    const opening = before + delimiter.slice(from - left);
    const closing = delimiter.slice(right - to) + after;
    const offset = opening.length + pad.length;
    textarea.setRangeText(opening + pad + selected + pad + closing, from, to);
    textarea.setSelectionRange(from + offset, from + offset + selected.length);
    return;
  }

  const lineStart = value.slice(0, start).lastIndexOf('\n') + 1;
  const lineEnd = end > start && value[end - 1] === '\n' ? end - 1 : end;
  const replacement = value
    .slice(lineStart, lineEnd)
    .split('\n')
    .map(line => marker + line)
    .join('\n');
  textarea.setRangeText(replacement, lineStart, lineEnd);
  textarea.setSelectionRange(
    start + marker.length,
    lineStart + replacement.length
  );
}
