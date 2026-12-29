import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useRef, useState } from 'react';

import Dialog from './Dialog';

function Note() {
  const [open, setOpen] = useState(false);
  const close = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button onClick={() => setOpen(true)}>열기</button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="메모"
        initialFocusRef={close}
      >
        <input aria-label="내용" />
        <button ref={close} onClick={() => setOpen(false)}>
          닫기
        </button>
      </Dialog>
    </>
  );
}

test('처음 포커스 가능한 요소보다 지정한 버튼을 우선한다', async () => {
  render(<Note />);
  fireEvent.click(screen.getByRole('button', { name: '열기' }));
  const close = screen.getByRole('button', { name: '닫기' });
  await waitFor(() => expect(close).toHaveFocus());
});

test('현재 창의 한글 조합은 보호하고 새 창에서는 바로 Esc로 닫을 수 있다', async () => {
  render(<Note />);
  const opener = screen.getByRole('button', { name: '열기' });
  fireEvent.click(opener);
  const input = screen.getByRole('textbox');
  input.focus();
  fireEvent.compositionStart(input);
  fireEvent.keyDown(input, { key: 'Escape', isComposing: true });
  expect(input).toBeInTheDocument();
  fireEvent.compositionEnd(input, { data: '글' });
  fireEvent.keyDown(input, { key: 'Escape' });
  expect(input).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: '닫기' }));
  expect(input).not.toBeInTheDocument();
  fireEvent.click(opener);
  const next = screen.getByRole('textbox');
  next.focus();
  fireEvent.keyDown(next, { key: 'Escape' });
  await waitFor(() => expect(next).not.toBeInTheDocument());
});
