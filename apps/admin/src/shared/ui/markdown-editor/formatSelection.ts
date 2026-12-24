type Format = 'bold' | 'italic' | 'code' | 'heading' | 'list' | 'quote';

const markers = {
  bold: '**',
  italic: '*',
  code: '`',
  heading: '## ',
  list: '- ',
  quote: '> ',
};

/** 인라인 서식은 선택한 텍스트에, 블록 서식은 선택 범위가 걸친 줄에 적용한다. */
export function formatSelection(textarea: HTMLTextAreaElement, format: Format) {
  const { selectionStart: start, selectionEnd: end, value } = textarea;
  const marker = markers[format];
  if (format === 'bold' || format === 'italic' || format === 'code') {
    const range = value.slice(start, end);
    let selected = range.trim();
    const from = start + range.indexOf(selected);
    const to = from + selected.length;
    let delimiter = marker;
    if (format === 'code') {
      const runs = new Set(selected.match(/`+/g));
      for (const ticks of runs) {
        if (ticks.length >= delimiter.length) delimiter = ticks + marker;
      }
      // 줄 첫머리의 백틱 3개 이상은 첫 줄에 다른 백틱이 없으면 코드 블록을 연다.
      if (delimiter.length >= 3 && /^[^`\n]*\n/.test(selected)) {
        const prefix = value.slice(value.lastIndexOf('\n', from - 1) + 1, from);
        if (/^(?:[ \t>]|(?:[-+*]|\d{1,9}[.)])[ \t])*$/.test(prefix)) {
          if (!runs.has('`')) delimiter = '`';
          else if (!runs.has('``')) delimiter = '``';
          // 짧은 구분자가 모두 본문에 있으면 인라인 코드의 줄바꿈 규칙을 적용한다.
          else selected = selected.replaceAll('\n', ' ');
        }
      }
    }
    const pad = format === 'code' && /^`|`$/.test(selected) ? ' ' : '';
    const offset = delimiter.length + pad.length;
    textarea.setRangeText(
      delimiter + pad + selected + pad + delimiter,
      from,
      to
    );
    textarea.setSelectionRange(from + offset, to + offset);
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
