type Format = 'bold' | 'italic' | 'code' | 'heading' | 'list' | 'quote';

const markers = {
  bold: '**',
  italic: '*',
  code: '`',
  heading: '## ',
  list: '- ',
  quote: '> ',
};

function hasCodeBoundary(value: string, from: number, to: number, pad: string) {
  const start = value.lastIndexOf('\n', from - 1) + 1;
  const end = value.indexOf('\n', to);
  const lines = value.slice(start, end < 0 ? undefined : end);
  if (
    /^(?:[ \t>]|(?:[-+*]|\d{1,9}[.)])[ \t])*`{3,}[^`\n]*$/m.test(lines) &&
    value.trim().includes('\n')
  )
    return true;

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

function codeDelimiter(
  runs: ReadonlySet<string>,
  adjacent: number,
  before: string
) {
  let length = Math.max(1, adjacent);
  for (const ticks of runs) length = Math.max(length, ticks.length + 1);

  // 같은 문단에서만 앞의 짝 없는 구분자가 새 코드의 시작을 닫을 수 있다.
  const lines = before.split('\n');
  const block = /^[ \t]*(?:>|#{1,6}(?:[ \t]|$)|`{3,}[^`]*$|~{3,})/;
  const item = /^[ \t]*(?:[-+*]|\d{1,9}[.)])[ \t]/;
  let start = lines.length - 1;
  const quote = lines[start].match(/^(?:> )+/)?.[0] ?? '';
  if (!block.test(lines[start].slice(quote.length))) {
    while (start > 0 && !item.test(lines[start].slice(quote.length))) {
      const previous = lines[start - 1];
      if (!previous.startsWith(quote)) break;
      const content = previous.slice(quote.length);
      if (!content.trim() || block.test(content)) break;
      start--;
    }
  }
  const paragraph = lines.slice(start).join('\n');
  const unpaired = new Set<number>();
  for (const ticks of paragraph.match(/`+/g) ?? []) {
    if (!unpaired.delete(ticks.length)) unpaired.add(ticks.length);
  }
  while (unpaired.has(length)) length++;
  return { delimiter: '`'.repeat(length), unpaired };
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
    if (format === 'code') {
      if (hasCodeBoundary(value, from, to, pad)) return;
      const runs = new Set(selected.match(/`+/g));
      while (value[left - 1] === marker) left--;
      while (value[right] === marker) right++;
      const adjacent = Math.max(from - left, right - to);
      const prefix = value.slice(value.lastIndexOf('\n', left - 1) + 1, left);
      const choice = codeDelimiter(runs, adjacent, value.slice(0, left));
      delimiter = choice.delimiter;
      if (delimiter.length >= 3 && /^[^`\n]*\n/.test(selected)) {
        if (/^(?:[ \t>]|(?:[-+*]|\d{1,9}[.)])[ \t])*$/.test(prefix)) {
          const short = ['`', '``'].filter(
            tick => tick.length >= adjacent && !runs.has(tick)
          );
          const safe = short.find(tick => !choice.unpaired.has(tick.length));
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
    const opening = delimiter.slice(from - left);
    const closing = delimiter.slice(right - to);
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
