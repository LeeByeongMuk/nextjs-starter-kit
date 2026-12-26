import { readPosts } from '@entities/post';
import { jest } from '@jest/globals';
import { saveCollection } from '@shared/lib/collection';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

import PostEditorView from './PostEditorView';

function mount(path = '/posts/new') {
  const router = createMemoryRouter(
    [
      { path: '/posts/new', Component: PostEditorView },
      { path: '/posts/:postId/edit', Component: PostEditorView },
      { path: '/posts', element: <p>목록</p> },
    ],
    { initialEntries: [path] }
  );
  render(<RouterProvider router={router} />);
  return router;
}

it('빈 제목과 공백 본문은 저장하지 않고 첫 오류에 초점을 둔다', async () => {
  mount();
  fireEvent.change(screen.getByLabelText('본문'), { target: { value: '   ' } });
  fireEvent.click(screen.getByRole('button', { name: '저장' }));
  expect(await screen.findByText('제목을 입력해 주세요.')).toBeInTheDocument();
  expect(screen.getByLabelText('본문')).toHaveAccessibleDescription(
    '본문을 입력해 주세요.'
  );
  await waitFor(() => expect(screen.getByLabelText('제목')).toHaveFocus());
});

it('저장 실패 후 입력을 유지하고 재시도하면 새 게시글과 목록 조건을 보존한다', async () => {
  const router = mount('/posts/new?category=update&page=2');
  fireEvent.change(screen.getByLabelText('제목'), {
    target: { value: '새 소식' },
  });
  fireEvent.change(screen.getByLabelText('분류'), {
    target: { value: 'update' },
  });
  fireEvent.change(screen.getByLabelText('상태'), {
    target: { value: 'published' },
  });
  fireEvent.change(screen.getByLabelText('본문'), {
    target: { value: '본문 내용' },
  });
  const save = screen.getByRole('button', { name: '저장' });
  const storage = jest
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementationOnce(() => {
      throw new Error();
    });
  try {
    fireEvent.click(save);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '저장하지 못했습니다'
    );
    expect(screen.getByLabelText('제목')).toHaveValue('새 소식');
    expect(screen.getByLabelText('본문')).toHaveValue('본문 내용');
  } finally {
    storage.mockRestore();
  }
  fireEvent.click(save);
  await screen.findByText('목록');
  expect(router.state.location.search).toBe('?category=update&page=2');
  expect(readPosts()[0]).toMatchObject({
    title: '새 소식',
    body: '본문 내용',
    status: 'published',
    category: 'update',
  });
});

it('수정 시각이 같아도 다른 탭에서 쓴 본문을 덮어쓰지 않고 입력을 유지한다', async () => {
  mount('/posts/1/edit');
  fireEvent.change(screen.getByLabelText('제목'), {
    target: { value: '내가 입력한 제목' },
  });
  const [first, ...others] = readPosts();
  const updated = { ...first, body: '다른 탭에서 작성한 본문' };
  saveCollection('posts', [updated, ...others]);
  fireEvent.click(screen.getByRole('button', { name: '저장' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('최신 글');
  expect(screen.getByLabelText('제목')).toHaveValue('내가 입력한 제목');
  expect(readPosts()[0]).toEqual(updated);
});

it('기존 글의 제목만 바꾸면 본문과 작성자가 유지된다', async () => {
  const first = readPosts()[0];
  mount('/posts/1/edit');
  expect(screen.getByLabelText('본문')).toHaveValue(first.body);
  fireEvent.change(screen.getByLabelText('제목'), {
    target: { value: '제목 변경' },
  });
  fireEvent.click(screen.getByRole('button', { name: '저장' }));
  await screen.findByText('목록');
  expect(readPosts()[0]).toMatchObject({
    id: '1',
    title: '제목 변경',
    body: first.body,
    author: first.author,
  });
});

it('변경을 버리기 전 취소하면 이어 쓰고, 확인하면 목록으로 돌아간다', async () => {
  mount();
  fireEvent.change(screen.getByLabelText('제목'), {
    target: { value: '작성 중' },
  });
  const cancel = screen.getByRole('button', { name: '취소' });
  fireEvent.click(cancel);
  const confirm = await screen.findByRole('alertdialog');
  fireEvent.click(within(confirm).getByRole('button', { name: '취소' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(screen.getByLabelText('제목')).toHaveValue('작성 중');
  fireEvent.click(cancel);
  fireEvent.click(await screen.findByRole('button', { name: '나가기' }));
  expect(await screen.findByText('목록')).toBeInTheDocument();
});

it('없는 글에는 검색 결과로 복귀하는 링크를 제공한다', () => {
  mount('/posts/missing/edit?q=test');
  expect(screen.getByRole('link')).toHaveAttribute('href', '/posts?q=test');
});
