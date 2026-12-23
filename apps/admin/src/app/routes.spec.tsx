import { jest } from '@jest/globals';
import { saveCollection } from '@shared/lib/collection';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { routes } from './routes';

// Jest가 화면별 모듈을 처음 변환하는 시간은 화면 전환의 대기 시간과 분리한다.
beforeAll(async () => {
  await import('@views/members');
  await import('@views/posts');
  await import('@views/post-editor');
});

function visit(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

test('루트에서 회원 목록을 열고 메뉴로 게시글 작성 화면까지 이동한다', async () => {
  const router = visit('/');
  await screen.findByRole('heading', { name: '회원 관리' });
  expect(router.state.location.pathname).toBe('/members');
  expect(screen.getByRole('link', { name: '본문으로 이동' })).toHaveAttribute(
    'href',
    '#content'
  );
  expect(screen.getByRole('link', { name: '회원 관리' })).toHaveAttribute(
    'aria-current',
    'page'
  );
  fireEvent.click(screen.getByRole('link', { name: '게시글 관리' }));
  await screen.findByRole('heading', { name: '게시글 관리' });
  fireEvent.click(screen.getByRole('link', { name: '게시글 작성' }));
  await screen.findByRole('heading', { name: '게시글 작성' });
  expect(screen.getByRole('link', { name: '게시글 관리' })).toHaveAttribute(
    'aria-current',
    'page'
  );
  expect(
    screen.queryByRole('button', { name: '예제 초기화' })
  ).not.toBeInTheDocument();
});

test('잘못된 주소에서 목록으로 이동할 수 있다', async () => {
  visit('/missing');
  expect(
    await screen.findByRole('heading', { name: '페이지를 찾을 수 없습니다' })
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: '회원 목록으로 돌아가기' }));
  expect(
    await screen.findByRole('heading', { name: '회원 관리' })
  ).toBeInTheDocument();
});

test('수정 화면에서 돌아오면 목록의 정렬과 편집한 행의 초점을 복원한다', async () => {
  const router = visit('/posts/1/edit?sort=-updatedAt');
  await screen.findByRole('heading', { name: '게시글 수정' });
  fireEvent.click(screen.getByRole('button', { name: '취소' }));
  expect(
    await screen.findByRole('button', { name: /연말 고객센터/ })
  ).toHaveFocus();
  expect(router.state.location.search).toBe('?sort=-updatedAt');
  fireEvent.click(
    screen.getByRole('button', { name: /수정일 내림차순 정렬 해제/ })
  );
  expect(router.state.location.search).toBe('');
});

test('수정한 글이 기존 목록 조건에서 빠지면 목록 제목으로 초점을 옮긴다', async () => {
  visit('/posts/1/edit?status=published');
  await screen.findByRole('heading', { name: '게시글 수정' });
  fireEvent.change(screen.getByLabelText('상태'), {
    target: { value: 'draft' },
  });
  fireEvent.click(screen.getByRole('button', { name: '저장' }));
  expect(
    await screen.findByRole('heading', { name: '게시글 관리' })
  ).toHaveFocus();
  expect(screen.queryByText(/연말 고객센터/)).not.toBeInTheDocument();
});

test('초기화를 취소하거나 저장소 접근이 차단되면 저장한 값을 보존한다', async () => {
  visit('/members');
  const reset = await screen.findByRole('button', { name: '예제 초기화' });
  fireEvent.click(reset);
  const dialog = within(screen.getByRole('alertdialog'));
  expect(dialog.getByRole('button', { name: '취소' })).toHaveFocus();
  fireEvent.click(dialog.getByRole('button', { name: '취소' }));
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  const remove = jest
    .spyOn(Storage.prototype, 'removeItem')
    .mockImplementation(() => {
      throw new Error('브라우저 저장 권한 없음');
    });
  try {
    fireEvent.click(reset);
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: '초기화',
      })
    );
    expect(
      await screen.findByText(/초기화하지 못했습니다/)
    ).toBeInTheDocument();
  } finally {
    remove.mockRestore();
  }
});

test('저장 형식이 손상되면 조용히 덮어쓰는 대신 재시도와 초기화를 제공한다', async () => {
  saveCollection('members', ['잘못된 형식']);
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    visit('/members');
    expect(
      await screen.findByRole('heading', {
        name: '예제 데이터를 읽을 수 없습니다',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '다시 시도' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '예제 초기화' })
    ).toBeInTheDocument();
    expect(localStorage.length).toBe(1);
  } finally {
    log.mockRestore();
  }
});
