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

import PostsView from './PostsView';

function mount(path: string) {
  const router = createMemoryRouter(
    [{ path: '/posts', Component: PostsView }],
    { initialEntries: [path] }
  );
  render(<RouterProvider router={router} />);
  return router;
}

it('상세를 열면 주소에 선택이 남고 수정과 닫기는 목록 조건을 유지한다', async () => {
  const router = mount('/posts?category=notice&status=published');
  const opener = screen.getByRole('button', { name: /연말 고객센터/ });
  opener.focus();
  fireEvent.click(opener);
  const dialog = await screen.findByRole('dialog', { name: /연말 고객센터/ });
  expect(router.state.location.search).toContain('post=1');
  expect(await within(dialog).findByText('오후 3시')).toBeInTheDocument();
  expect(within(dialog).getByRole('link', { name: '수정' })).toHaveAttribute(
    'href',
    '/posts/1/edit?category=notice&status=published'
  );
  fireEvent.click(within(dialog).getByRole('button', { name: '닫기' }));
  await waitFor(() => expect(opener).toHaveFocus());
  expect(router.state.location.search).toBe(
    '?category=notice&status=published'
  );
});

it('삭제 확인 중 다른 탭에서 제목만 바꾸고 수정 시각이 같아도 글을 남긴다', async () => {
  mount('/posts?post=1');
  const detail = await screen.findByRole('dialog');
  fireEvent.click(within(detail).getByRole('button', { name: '삭제' }));
  const [first, ...others] = readPosts();
  const updated = { ...first, title: '다른 탭에서 바꾼 제목' };
  saveCollection('posts', [updated, ...others]);
  fireEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', {
      name: '삭제',
    })
  );
  expect(await within(detail).findByRole('alert')).toHaveTextContent('최신 글');
  expect(readPosts()[0]).toEqual(updated);
});

it('삭제를 취소하거나 저장에 실패하면 글이 남고 재시도 성공 후에는 사라진다', async () => {
  mount('/posts?post=1');
  const detail = await screen.findByRole('dialog');
  const remove = within(detail).getByRole('button', { name: '삭제' });
  fireEvent.click(remove);
  fireEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', {
      name: '취소',
    })
  );
  expect(readPosts()[0].id).toBe('1');
  fireEvent.click(remove);
  const storage = jest
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementationOnce(() => {
      throw new Error();
    });
  try {
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: '삭제',
      })
    );
    expect(await within(detail).findByRole('alert')).toHaveTextContent(
      '삭제하지 못했습니다'
    );
    expect(readPosts()[0].id).toBe('1');
  } finally {
    storage.mockRestore();
  }
  fireEvent.click(remove);
  fireEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', {
      name: '삭제',
    })
  );
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(readPosts().some(post => post.id === '1')).toBe(false);
  expect(screen.queryByRole('button', { name: /연말 고객센터/ })).toBeNull();
});

it('없는 상세 주소에서 목록으로 돌아간다', async () => {
  const router = mount('/posts?post=missing');
  expect(
    await screen.findByRole('dialog', { name: '게시글을 찾을 수 없습니다' })
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '닫기' }));
  await waitFor(() => expect(router.state.location.search).toBe(''));
});
