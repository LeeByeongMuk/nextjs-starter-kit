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
    const selected = range.trim();
    const from = start + range.indexOf(selected);
    const to = from + selected.length;
    let delimiter = marker;
    if (format === 'code') {
      for (const [ticks] of selected.matchAll(/`+/g)) {
        if (ticks.length >= delimiter.length) delimiter = ticks + marker;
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
