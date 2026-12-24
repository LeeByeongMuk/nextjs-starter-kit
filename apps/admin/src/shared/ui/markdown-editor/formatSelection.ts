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

function currentParagraph(value: string, end: number) {
  // 같은 문단에서만 앞의 짝 없는 구분자가 새 코드의 시작을 닫을 수 있다.
  const lines = value.slice(0, end).split('\n');
  const block = /^[ \t]*(?:>|#{1,6}(?:[ \t]|$)|`{3,}[^`]*$|~{3,})/;
  const divider = /^ {0,3}(?:([*_-])(?:[ \t]*\1){2,}|=+|-+)[ \t]*$/;
  const item = /^[ \t]*(?:(?:[-+*]|\d{1,9}[.)])[ \t]+)+/;
  let start = lines.length - 1;
  const quote = lines[start].match(/^(?:> )+/)?.[0] ?? '';
  // 줄 앞의 백틱만 잘라 보면 인라인 코드도 여는 펜스처럼 보인다.
  const lineEnd = value.indexOf('\n', end);
  const line = value.slice(
    end - lines[start].length,
    lineEnd < 0 ? undefined : lineEnd
  );
  if (!block.test(line.slice(quote.length))) {
    while (start > 0 && !item.test(lines[start].slice(quote.length))) {
      const previous = lines[start - 1];
      if (!previous.startsWith(quote)) break;
      const content = previous.slice(quote.length);
      if (!content.trim() || block.test(content)) break;
      start--;
    }
  }
  // 목록 표식의 너비를 제외한 뒤에 구분선과 밑줄 제목의 들여쓰기를 센다.
  const marker = lines[start].slice(quote.length).match(item)?.[0] ?? '';
  const indent = quote + ' '.repeat(marker.length);
  for (let i = lines.length - 2; i >= start; i--) {
    const line = lines[i];
    const offset = line.startsWith(indent) ? indent.length : quote.length;
    if (divider.test(line.slice(offset))) return lines.slice(i + 1).join('\n');
  }
  return lines.slice(start).join('\n');
}

function scanTicks(paragraph: string) {
  const source = paragraph.replaceAll('\\\\', '  ');
  const runs = Array.from(source.matchAll(/`+/g));
  const widths = runs.map(run => run[0].length);
  const unpaired = new Set<number>();
  let adjacent = 0;
  let closed = false;
  for (let i = 0; i < runs.length; i++) {
    // 코드 밖에서만 역슬래시가 다음 백틱을 이스케이프한다.
    const width = widths[i] - Number(source[runs[i].index - 1] === '\\');
    if (width === 0) continue;
    const end = widths.indexOf(width, i + 1);
    if (end !== -1) {
      i = end;
      closed = i === runs.length - 1 && source.endsWith('`');
    } else if (i === runs.length - 1 && source.endsWith('`')) {
      adjacent = width;
    } else unpaired.add(width);
  }
  return { adjacent, closed, unpaired };
}

function codeContext(value: string, from: number, to: number) {
  const paragraph = currentParagraph(value, from).split('');
  const offset = from - paragraph.length;
  let inside = false;
  let opens = false;
  // 미리보기와 같은 구문 분석 결과에서 실제 코드와 링크의 원문 범위를 구한다.
  if (paragraph.includes('`') || value[to] === '`')
    Markdown({
      children: value,
      remarkPlugins: [remarkGfm],
      allowElement(node, _, parent) {
        const start = node.position?.start.offset;
        const end = node.position?.end.offset;
        if (start === undefined || end === undefined) return true;
        if (
          node.tagName === 'code' &&
          parent?.type === 'element' &&
          parent.tagName !== 'pre'
        ) {
          inside ||= start < from && to < end;
          opens ||= start === to;
        }
        // 본문과 이어질 수 없는 링크 목적지와 제목은 짝 없는 백틱에서 뺀다.
        if (
          (node.tagName === 'a' || node.tagName === 'img') &&
          end > offset &&
          end <= from
        ) {
          const labelEnd = node.children.at(-1)?.position?.end.offset ?? start;
          paragraph.fill(' ', Math.max(0, labelEnd - offset), end - offset);
        }
        return true;
      },
    });
  return { ...scanTicks(paragraph.join('')), inside, opens };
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
