import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';

import MarkdownEditor from './MarkdownEditor';

function Field({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  return <MarkdownEditor label="문서" value={value} onChange={setValue} />;
}

it('선택한 문구에만 서식을 입히고 같은 문구를 계속 선택한다', () => {
  render(<Field initial="첫 줄과 다음 줄" />);
  const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
  editor.setSelectionRange(4, 8);
  fireEvent.click(screen.getByRole('button', { name: '굵게' }));
  expect(editor).toHaveValue('첫 줄과 **다음** 줄');
  expect(editor).toHaveFocus();
  expect(editor.selectionStart).toBe(7);
  expect(editor.selectionEnd).toBe(9);
});

it.each([
  ['alpha beta', '`alpha beta`'],
  ['alpha `beta` gamma', '``alpha `beta` gamma``'],
  ['`alpha', '`` `alpha ``'],
  ['omega`', '`` omega` ``'],
  ['``', '``` `` ```'],
  ['```', '```` ``` ````'],
  ['`a` and ``b``', '``` `a` and ``b`` ```'],
])('인라인 코드 안의 백틱과 선택 범위를 보존한다 (%s)', (text, expected) => {
  const { container } = render(<Field initial={text} />);
  const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
  editor.setSelectionRange(0, text.length);
  fireEvent.click(screen.getByRole('button', { name: '인라인 코드' }));
  expect(editor).toHaveValue(expected);
  expect(editor.value.slice(editor.selectionStart, editor.selectionEnd)).toBe(
    text
  );
  fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
  const codes = container.querySelectorAll('p > code');
  expect(codes).toHaveLength(1);
  expect(codes[0].textContent).toBe(text);
});

it.each([
  ['', 'alpha\nx``y\nomega', '`'],
  ['', '  "alpha"\nx``y  ', '`'],
  ['앞 문단\n\n', "   'alpha'\nx```y  ", '`'],
  ['> ', '  alpha\n``x``\nomega  ', '`'],
  ['- ', 'alpha\nx`a```y', '``'],
  ['문장 중간 ', 'alpha\nx`a``y', '```'],
])(
  '여러 줄의 인라인 코드를 코드 블록으로 열지 않는다 (%s%s)',
  (before, range, delimiter) => {
    const { container } = render(<Field initial={before + range} />);
    const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
    editor.setSelectionRange(before.length, before.length + range.length);
    fireEvent.click(screen.getByRole('button', { name: '인라인 코드' }));
    const selected = range.trim();
    expect(editor.value).toBe(
      before + range.replace(selected, delimiter + selected + delimiter)
    );
    expect(editor.value.slice(editor.selectionStart, editor.selectionEnd)).toBe(
      selected
    );
    fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
    expect(container.querySelector('pre')).toBeNull();
    const codes = container.querySelectorAll('code');
    expect(codes).toHaveLength(1);
    expect(codes[0].textContent).toBe(selected.replaceAll('\n', ' '));
  }
);

it.each([
  ['a\nb` + `c', '`'],
  ['a\nb` tail', ''],
  ['a\nb\nc` tail', ''],
])(
  '선택 앞 백틱과 합쳐진 구분자가 다음 문단을 코드 블록으로 만들지 않는다 (%s)',
  (selected, trailing) => {
    const after = '\n\n다음 문단';
    const { container } = render(
      <Field initial={'`' + selected + trailing + after} />
    );
    const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
    editor.setSelectionRange(1, 1 + selected.length);
    fireEvent.click(screen.getByRole('button', { name: '인라인 코드' }));
    expect(editor).toHaveValue('``' + selected + '``' + after);
    expect(editor.value.slice(editor.selectionStart, editor.selectionEnd)).toBe(
      selected
    );
    fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
    expect(container.querySelector('pre')).toBeNull();
    expect(container.querySelector('p > code')?.textContent).toBe(
      selected.replaceAll('\n', ' ')
    );
    expect(screen.getByText('다음 문단').tagName).toBe('P');
  }
);

it.each([
  ['alpha\n```\nbeta\n```', 'alpha\n```\nbeta\n```'],
  ['```\nbeta\n```', '```'],
  ['```js\nbeta\n```', '```js'],
  ['```js\nbeta\n```', 'beta'],
  ['~~~js\nbeta\n~~~', 'eta'],
  ['~~~js\nbeta\n~~~', '~~~'],
  ['> ```js\n> beta\n> ```', 'beta'],
  ['    beta', 'beta'],
  ['- ```js\n  beta\n  ```', '- ```js'],
])('코드 블록의 경계와 다음 문단을 유지한다 (%s, %s)', (block, selected) => {
  const text = block + '\n\n다음 문단';
  const { container } = render(<Field initial={text} />);
  const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
  const start = block.lastIndexOf(selected);
  editor.setSelectionRange(start, start + selected.length);
  fireEvent.click(screen.getByRole('button', { name: '인라인 코드' }));
  expect(editor).toHaveValue(text);
  expect(editor.selectionStart).toBe(start);
  expect(editor.selectionEnd).toBe(start + selected.length);
  fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
  expect(container.querySelector('pre > code')?.textContent).toBe('beta\n');
  expect(screen.getByText('다음 문단').tagName).toBe('P');
});

it.each([
  ['a\nb`c', ''],
  ['a\nb\nc`d', ''],
  ['a\nb`', ' '],
  ['a`', ' '],
])(
  '인라인 코드를 다시 적용해도 구분자와 다음 문단을 유지한다 (%s)',
  (text, pad) => {
    const after = '\n\n다음 문단';
    const { container } = render(<Field initial={text + after} />);
    const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
    editor.setSelectionRange(0, text.length);
    const code = screen.getByRole('button', { name: '인라인 코드' });
    fireEvent.click(code);
    fireEvent.click(code);
    expect(editor).toHaveValue('``' + pad + text + pad + '``' + after);
    expect(editor.value.slice(editor.selectionStart, editor.selectionEnd)).toBe(
      text
    );
    fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
    expect(container.querySelectorAll('p > code')).toHaveLength(1);
    expect(container.querySelector('p > code')?.textContent).toBe(
      text.replaceAll('\n', ' ')
    );
    expect(screen.getByText('다음 문단').tagName).toBe('P');
  }
);

it.each([
  ['C:\\` 경로 `x`', 'C:\\', '`C:\\` 경로 `x`', ['C:\\', 'x']],
  ['[a](/ "`" ) b `c`', 'b', '[a](/ "`" ) `b` `c`', ['b', 'c']],
  ['[a](/`) b `c`', 'b', '[a](/`) `b` `c`', ['b', 'c']],
  ['[![a](/)](/ "`") b `c`', 'b', '[![a](/)](/ "`") `b` `c`', ['b', 'c']],
  ['요청`GET`', '요청', '`요청` `GET`', ['요청', 'GET']],
  ['`GET`요청`PUT`', '요청', '`GET` `요청` `PUT`', ['GET', '요청', 'PUT']],
  ['`GET`요청', '요청', '`GET` `요청`', ['GET', '요청']],
  ['`GET 요청`', '요청', '`GET 요청`', ['GET 요청']],
  ['`GET 요청`', 'GET', '`GET 요청`', ['GET 요청']],
  ['`GET 요청 등록`', '요청', '`GET 요청 등록`', ['GET 요청 등록']],
  ['``GET `요청` 한다``', '요청', '``GET `요청` 한다``', ['GET `요청` 한다']],
  [
    '기호 ``` 예시\n```a`b',
    'a`b',
    '기호 ``` 예시\n``` ``a`b``',
    ['예시', 'a`b'],
  ],
  ['foo`\n일반 문구\n`', 'foo', '`foo` `\n일반 문구\n`', ['foo', '일반 문구']],
  ['foo`\n**\n`', 'foo', '`foo` `\n**\n`', ['foo', '**']],
  ['foo`\n*_*\n`', 'foo', '`foo` `\n*_*\n`', ['foo', '*_*']],
  ['foo`\n    ***\n`', 'foo', '`foo` `\n    ***\n`', ['foo', '    ***']],
  ['\\`foo', 'foo', '\\``foo`', ['foo']],
  ['```a`b``c```\nx\ny', 'x\ny', '```a`b``c```\n`x\ny`', ['a`b``c', 'x y']],
  ['`GET` POST `PUT`', 'POST', '`GET` `POST` `PUT`', ['GET', 'POST', 'PUT']],
  ['x `alpha` y', '`alpha', 'x `alpha` y', ['alpha']],
  ['x `alpha` y', 'alpha`', 'x `alpha` y', ['alpha']],
  ['`one` `two`', '`one` `two', '`` `one` `two ``', ['`one` `two']],
  ['`a` `b` `c`', '`a` `b', '`` `a` `b `` `c`', ['`a` `b', 'c']],
  ['`a\\` `b`', 'b', '`a\\` `b`', ['a\\', 'b']],
  ['`a\\`b` foo', 'foo', '`a\\`b` ``foo``', ['a\\', 'foo']],
  ['`C:\\`경로', '경로', '`C:\\` `경로`', ['C:\\', '경로']],
  ['기호 ``` 예시 a``b', 'a``b', '기호 ``` 예시 ````a``b````', ['a``b']],
  ['기호 ``` 예시\na``b', 'a``b', '기호 ``` 예시\n````a``b````', ['a``b']],
  ['기호 ``` 예시\n\na``b', 'a``b', '기호 ``` 예시\n\n```a``b```', ['a``b']],
  ['# 기호 ``` 예시\na``b', 'a``b', '# 기호 ``` 예시\n```a``b```', ['a``b']],
  [
    '```alpha``` POST\n\n끝',
    'POST',
    '```alpha``` `POST`\n\n끝',
    ['alpha', 'POST'],
  ],
] as const)(
  '일반 문구와 기존 인라인 코드의 경계를 구분한다 (%s, %s)',
  (text, selected, expected, codes) => {
    const { container } = render(<Field initial={text} />);
    const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
    const start = text.indexOf(selected);
    editor.setSelectionRange(start, start + selected.length);
    fireEvent.click(screen.getByRole('button', { name: '인라인 코드' }));
    expect(editor).toHaveValue(expected);
    expect(editor.value.slice(editor.selectionStart, editor.selectionEnd)).toBe(
      selected
    );
    fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
    expect(
      Array.from(
        container.querySelectorAll('p > code'),
        code => code.textContent
      )
    ).toEqual(codes);
  }
);

it.each([
  ['foo`\n***\n`bar`', 'hr'],
  ['foo`\n   _ \t_ _  \n`bar`', 'hr'],
  ['foo`\n- - -\n`bar`', 'hr'],
  ['foo`\n---\n`bar`', 'h2'],
  ['foo`\n===\n`bar`', 'h2'],
  ['- foo`\n  ***\n  `bar`', 'li hr'],
  ['10. foo`\n    ***\n    `bar`', 'ol li hr'],
  ['> foo`\n> ___\n> `bar`', 'blockquote hr'],
])('구분선이나 제목 너머의 백틱은 다른 문단에 남긴다 (%s)', (text, block) => {
  const { container } = render(<Field initial={text} />);
  const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
  const start = text.indexOf('foo');
  editor.setSelectionRange(start, start + 3);
  fireEvent.click(screen.getByRole('button', { name: '인라인 코드' }));
  expect(editor).toHaveValue(text.replace('foo', '`foo'));
  expect(editor.value.slice(editor.selectionStart, editor.selectionEnd)).toBe(
    'foo'
  );
  fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
  expect(container.querySelector(block)).toBeInTheDocument();
  expect(
    Array.from(container.querySelectorAll('code'), code => code.textContent)
  ).toEqual(['foo', 'bar']);
});

it.each([
  ['| x` | `y |\n| --- | --- |', 'columnheader'],
  ['| a | b |\n| --- | --- |\n| x` | `y |', 'cell'],
] as const)('표의 각 셀에서 백틱을 독립적으로 계산한다 (%s)', (text, role) => {
  render(<Field initial={text} />);
  const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
  const start = text.indexOf('y');
  editor.setSelectionRange(start, start + 1);
  fireEvent.click(screen.getByRole('button', { name: '인라인 코드' }));
  expect(editor).toHaveValue(text.replace('y', 'y`'));
  fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
  expect(screen.getByRole(role, { name: 'x`' })).toBeInTheDocument();
  expect(
    screen.getByRole(role, { name: 'y' }).querySelector('code')
  ).toHaveTextContent('y');
});

it.each([
  ['![a`](/)', 'a`', '``'],
  ['![a](/ "`")', 'a', '`'],
  ['![a](/`)', 'a', '`'],
])(
  '이미지의 설명과 목적지를 구분해 옆 문구를 코드로 표시한다 (%s)',
  (image, alt, tick) => {
    const { container } = render(<Field initial={image + ' b'} />);
    const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
    editor.setSelectionRange(image.length + 1, image.length + 2);
    fireEvent.click(screen.getByRole('button', { name: '인라인 코드' }));
    expect(editor).toHaveValue(image + ' ' + tick + 'b' + tick);
    fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
    expect(screen.getByText(alt).tagName).toBe('SPAN');
    expect(container.querySelector('p > code')).toHaveTextContent('b');
  }
);

it.each(['# 제목', '> 인용', '- 항목', '~~~txt'])(
  '블록 표식까지 코드로 감싸도 앞 문구와 다음 문단은 코드에 넣지 않는다 (%s)',
  selected => {
    const before = '기호 ` 설명\n';
    const after = selected.startsWith('~') ? '' : '\n\n다음 문단';
    const { container } = render(<Field initial={before + selected + after} />);
    const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
    editor.setSelectionRange(before.length, before.length + selected.length);
    fireEvent.click(screen.getByRole('button', { name: '인라인 코드' }));
    expect(editor).toHaveValue(before + '``' + selected + '``' + after);
    expect(editor.value.slice(editor.selectionStart, editor.selectionEnd)).toBe(
      selected
    );
    fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
    expect(
      Array.from(container.querySelectorAll('code'), node => node.textContent)
    ).toEqual([selected]);
    expect(container.querySelector('p')).toHaveTextContent('기호 ` 설명');
    if (after) expect(screen.getByText('다음 문단').tagName).toBe('P');
  }
);

it('목록 안의 제목과 다음 문단에서 백틱이 서로 짝을 이루지 않는다', () => {
  const text = '- # `\n  `foo';
  const { container } = render(<Field initial={text} />);
  const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
  editor.setSelectionRange(text.indexOf('foo'), text.length);
  fireEvent.click(screen.getByRole('button', { name: '인라인 코드' }));
  expect(editor).toHaveValue(text + '`');
  fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
  expect(screen.getByRole('heading', { name: '`' })).toBeInTheDocument();
  expect(container.querySelector('li > code')).toHaveTextContent('foo');
});

it.each(['<!-- ` -->', '<span title="`">xyz</span>'])(
  'HTML 원문 안의 백틱은 뒤따르는 인라인 코드와 짝짓지 않는다 (%s)',
  html => {
    const before = 'x ' + html + ' `` `a` ';
    const { container } = render(<Field initial={before + 'b'} />);
    const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
    editor.setSelectionRange(before.length, before.length + 1);
    fireEvent.click(screen.getByRole('button', { name: '인라인 코드' }));
    expect(editor).toHaveValue(before + '`b`');
    expect(editor.value.slice(editor.selectionStart, editor.selectionEnd)).toBe(
      'b'
    );
    fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
    expect(container.querySelector('p')?.textContent).toContain(html);
    expect(container.querySelector('p > span')).toBeNull();
    expect(
      Array.from(
        container.querySelectorAll('p > code'),
        node => node.textContent
      )
    ).toEqual(['a', 'b']);
  }
);

it('인라인 코드의 닫는 구분자를 다음 목록 항목에서 찾지 않는다', () => {
  const { container } = render(<Field initial={'- foo`\n- `bar`'} />);
  const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
  editor.setSelectionRange(2, 5);
  fireEvent.click(screen.getByRole('button', { name: '인라인 코드' }));
  expect(editor).toHaveValue('- `foo`\n- `bar`');
  fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
  expect(
    Array.from(container.querySelectorAll('li'), item => item.textContent)
  ).toEqual(['foo', 'bar']);
  expect(container.querySelectorAll('li > code')).toHaveLength(2);
});

it.each(['> 기호 ``` 예시\n> ', '- 기호 ``` 예시\n  '])(
  '인용과 목록에서 앞줄 대신 선택한 부분만 코드로 표시한다 (%s)',
  before => {
    const selected = 'a``b';
    const { container } = render(<Field initial={before + selected} />);
    const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
    editor.setSelectionRange(before.length, editor.value.length);
    fireEvent.click(screen.getByRole('button', { name: '인라인 코드' }));
    expect(editor).toHaveValue(before + '````a``b````');
    fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
    const codes = container.querySelectorAll('code');
    expect(codes).toHaveLength(1);
    expect(codes[0].textContent).toBe(selected);
  }
);

it.each([
  ['앞 `` 예시\n', 'alpha\nx`y'],
  ['기호 ` 예시\n', 'alpha\nx``y'],
])(
  '앞줄과 충돌하는 짧은 구분자만 남으면 본문과 선택을 유지한다 (%s)',
  (before, selected) => {
    const text = before + selected;
    const { container } = render(<Field initial={text} />);
    const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
    editor.setSelectionRange(before.length, text.length);
    fireEvent.click(screen.getByRole('button', { name: '인라인 코드' }));
    expect(editor).toHaveValue(text);
    expect(editor.value.slice(editor.selectionStart, editor.selectionEnd)).toBe(
      selected
    );
    fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
    expect(container.querySelector('code')).toBeNull();
  }
);

it('선택 양쪽의 백틱 두 개도 구분자 길이에 포함한다', () => {
  const text = '``a\nb`` + ``c``';
  const { container } = render(<Field initial={text + '\n\n다음 문단'} />);
  const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
  editor.setSelectionRange(2, text.length - 2);
  fireEvent.click(screen.getByRole('button', { name: '인라인 코드' }));
  fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
  expect(container.querySelector('pre')).toBeNull();
  expect(container.querySelector('p > code')?.textContent).toBe('a b`` + ``c');
  expect(screen.getByText('다음 문단').tagName).toBe('P');
});

it('짧은 구분자가 모두 쓰인 여러 줄도 하나의 인라인 코드로 표시한다', () => {
  const text = '  "alpha"\nx`a``y  ';
  const { container } = render(<Field initial={text} />);
  const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
  editor.select();
  fireEvent.click(screen.getByRole('button', { name: '인라인 코드' }));
  expect(editor).toHaveValue('  ```"alpha" x`a``y```  ');
  fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
  expect(container.querySelector('p > code')?.textContent).toBe(
    '"alpha" x`a``y'
  );
});

it.each([
  [1, 'alpha\nx`a``y', 'alpha x`a``y'],
  [2, 'alpha\nx`a``y\nomega', 'alpha x`a``y omega'],
  [1, 'a > b\n> x`a``y', 'a > b > x`a``y'],
  [2, 'alpha\n>>x`a``y', 'alpha >>x`a``y'],
  [0, 'alpha\n> x`a``y', 'alpha > x`a``y'],
])(
  '인라인 코드의 줄을 합칠 때 인용 %i단계의 표식만 제외한다 (%s)',
  (depth, text, expected) => {
    const { container } = render(<Field initial={text} />);
    const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
    editor.select();
    for (let i = 0; i < depth; i++)
      fireEvent.click(screen.getByRole('button', { name: '인용' }));
    fireEvent.click(screen.getByRole('button', { name: '인라인 코드' }));
    expect(editor).toHaveValue('> '.repeat(depth) + '```' + expected + '```');
    expect(editor.value.slice(editor.selectionStart, editor.selectionEnd)).toBe(
      expected
    );
    fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
    expect(container.querySelectorAll('blockquote')).toHaveLength(depth);
    expect(container.querySelector('p > code')?.textContent).toBe(expected);
  }
);

it('줄 단위 서식은 선택 시작 줄부터 적용하고 끝에 걸친 빈 선택은 제외한다', () => {
  render(<Field initial={'목차\n첫 항목\n둘째 항목\n예외'} />);
  const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
  editor.setSelectionRange(4, editor.value.indexOf('예외'));
  fireEvent.click(screen.getByRole('button', { name: '목록' }));
  expect(editor).toHaveValue('목차\n- 첫 항목\n- 둘째 항목\n예외');
});

it('빈 편집기에서 미리보기를 열고 마크다운을 입력하면 표를 표시한다', () => {
  render(<Field initial="" />);
  fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
  expect(
    screen.getByText('본문을 입력하면 여기에 표시됩니다.')
  ).toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox'), {
    target: { value: '| 이름 |\n| --- |\n| 민수 |' },
  });
  expect(screen.getByRole('cell', { name: '민수' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '미리보기 닫기' }));
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
});

it('미리보기에서 HTML, 외부 이미지, 스크립트 링크를 활성화하지 않는다', () => {
  const { container } = render(
    <Field
      initial={
        '<img src="https://example.com/x">\n\n![사진](https://example.com/y)\n\n[위험](javascript:alert) [안내](https://example.com)'
      }
    />
  );
  fireEvent.click(screen.getByRole('button', { name: '미리보기' }));
  expect(container.querySelector('img')).toBeNull();
  expect(screen.getByText('사진')).toBeInTheDocument();
  expect(screen.getByRole('link')).toHaveAttribute(
    'href',
    'https://example.com'
  );
});
