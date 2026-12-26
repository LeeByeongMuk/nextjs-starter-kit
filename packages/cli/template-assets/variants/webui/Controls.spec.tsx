import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useRef, useState } from 'react';

import Button from './Button';
import Dialog from './Dialog';
import Input from './Input';

function Editor() {
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button onClick={() => setOpen(true)}>이름 수정</Button>
      <Dialog
        open={open}
        title="이름 변경"
        description="새 이름을 입력해 주세요."
        initialFocusRef={input}
        onClose={() => setOpen(false)}
      >
        <label htmlFor="name">이름</label>
        <Input ref={input} id="name" name="name" autoComplete="name" />
        <Button onClick={() => setOpen(false)}>닫기</Button>
      </Dialog>
    </>
  );
}

test('대화상자는 지정한 입력에 초점을 두고 Esc로 닫으면 열기 버튼으로 돌아간다', async () => {
  render(<Editor />);
  const opener = screen.getByRole('button', { name: '이름 수정' });
  expect(opener).toHaveAttribute('type', 'button');
  opener.focus();
  fireEvent.click(opener);
  const dialog = screen.getByRole('dialog', { name: '이름 변경' });
  expect(dialog).toHaveAccessibleDescription('새 이름을 입력해 주세요.');
  const input = screen.getByRole('textbox', { name: '이름' });
  expect(input).toHaveFocus();
  fireEvent.keyDown(input, { key: 'Escape' });
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  await waitFor(() => expect(opener).toHaveFocus());
});
