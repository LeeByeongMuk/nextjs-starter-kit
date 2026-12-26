import { readMembers, saveMember } from '@entities/member';
import { jest } from '@jest/globals';
import { AdminRoleContext } from '@shared/api/admin';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { MembersView } from './MembersView';

function renderMembers(search = '') {
  const router = createMemoryRouter(
    [{ path: '/members', Component: MembersView }],
    {
      initialEntries: [`/members${search}`],
    }
  );
  return {
    router,
    ...render(
      <AdminRoleContext value="admin">
        <RouterProvider router={router} />
      </AdminRoleContext>
    ),
  };
}

const getDialog = async (name = '회원 상세') =>
  within(await screen.findByRole('dialog', { name }));
const waitForClose = () =>
  waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

test('검색 후 연달아 선택한 두 조건을 하나도 빠뜨리지 않는다', async () => {
  const { router } = renderMembers('?q=kim');
  act(() => {
    fireEvent.change(screen.getByLabelText('상태 필터'), {
      target: { value: 'active' },
    });
    fireEvent.change(screen.getByLabelText('역할 필터'), {
      target: { value: 'editor' },
    });
  });
  await waitFor(() =>
    expect(router.state.location.search).toBe(
      '?q=kim&status=active&role=editor'
    )
  );
  expect(screen.getAllByRole('row')).toHaveLength(2);
  expect(screen.getByRole('button', { name: /김서윤/ })).toBeInTheDocument();
});

test('이메일 검색과 역할·상태를 함께 적용하고 취소하면 목록과 초점을 복원한다', async () => {
  const { router } = renderMembers('?q=kim&role=editor&status=active');
  const opener = await screen.findByRole('button', { name: /김서윤/ });
  expect(
    screen.queryByRole('button', { name: /김소연|김도윤|신예원/ })
  ).not.toBeInTheDocument();
  opener.focus();
  fireEvent.click(opener);
  const dialog = await getDialog();
  expect(new URLSearchParams(router.state.location.search).get('member')).toBe(
    '1'
  );
  expect(dialog.getByLabelText('이름')).toHaveValue('김서윤');
  fireEvent.change(dialog.getByLabelText('역할'), {
    target: { value: 'admin' },
  });
  fireEvent.click(dialog.getByRole('button', { name: '취소' }));
  await waitForClose();
  expect(router.state.location.search).toBe('?q=kim&role=editor&status=active');
  const restored = screen.getByRole('button', { name: /김서윤/ });
  expect(restored).toHaveFocus();
  fireEvent.click(restored);
  expect((await getDialog()).getByLabelText('역할')).toHaveValue('editor');
});

test('공유한 주소로 연 상세에서 역할과 상태를 변경하면 새로고침 후에도 유지한다', async () => {
  const { unmount, router } = renderMembers('?role=editor&member=1');
  const dialog = await getDialog();
  expect(dialog.getByLabelText('이메일')).toHaveValue('seoyun.kim@example.com');
  fireEvent.change(dialog.getByLabelText('역할'), {
    target: { value: 'admin' },
  });
  fireEvent.change(dialog.getByLabelText('상태'), {
    target: { value: 'suspended' },
  });
  fireEvent.click(dialog.getByRole('button', { name: '저장' }));
  await waitForClose();
  expect(router.state.location.search).toBe('?role=editor');
  expect(
    screen.queryByRole('button', { name: /김서윤/ })
  ).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '회원 등록' })).toHaveFocus();
  unmount();

  renderMembers('?member=1');
  const saved = await getDialog();
  expect(saved.getByLabelText('역할')).toHaveValue('admin');
  expect(saved.getByLabelText('상태')).toHaveValue('suspended');
});

test('등록 시 빈 이름과 잘못된 이메일 및 대소문자만 다른 중복 이메일을 거절한다', async () => {
  renderMembers();
  fireEvent.click(screen.getByRole('button', { name: '회원 등록' }));
  const dialog = await getDialog('회원 등록');
  const name = dialog.getByLabelText('이름');
  const email = dialog.getByLabelText('이메일');
  const submit = dialog.getByRole('button', { name: '등록' });
  fireEvent.change(name, { target: { value: '   ' } });
  fireEvent.change(email, { target: { value: 'invalid' } });
  fireEvent.click(submit);
  expect(await dialog.findByText('이름을 입력해 주세요.')).toBeInTheDocument();
  expect(email).toHaveAccessibleDescription('이메일 형식을 확인해 주세요.');
  fireEvent.change(name, { target: { value: '고은솔' } });
  fireEvent.change(email, { target: { value: 'SEOYUN.KIM@example.com' } });
  fireEvent.click(submit);
  expect(await dialog.findByText(/이미 등록된 이메일/)).toBeInTheDocument();
  expect(email).toHaveFocus();
  fireEvent.change(email, { target: { value: 'eunsol.ko@example.com' } });
  fireEvent.click(submit);
  await waitForClose();
  const row = screen.getByRole('button', { name: /고은솔/ });
  expect(row).toHaveTextContent('eunsol.ko@example.com');
  expect(row).toHaveFocus();
  fireEvent.click(row);
  const created = await getDialog();
  expect(created.getByLabelText('역할')).toHaveValue('member');
  expect(created.getByLabelText('상태')).toHaveValue('pending');
});

test('현재 필터에 없는 회원을 등록하면 검색 조건과 등록 버튼의 초점을 유지한다', async () => {
  const { router } = renderMembers('?status=active');
  fireEvent.click(screen.getByRole('button', { name: '회원 등록' }));
  const dialog = await getDialog('회원 등록');
  fireEvent.change(dialog.getByLabelText('이름'), {
    target: { value: '대기 회원' },
  });
  fireEvent.change(dialog.getByLabelText('이메일'), {
    target: { value: 'pending@example.com' },
  });
  fireEvent.click(dialog.getByRole('button', { name: '등록' }));
  await waitForClose();
  expect(router.state.location.search).toBe('?status=active');
  expect(screen.queryByRole('button', { name: /대기 회원/ })).toBeNull();
  expect(screen.getByRole('button', { name: '회원 등록' })).toHaveFocus();
});

test('서버에서 등록한 회원은 목록을 다시 읽은 뒤 응답 ID로 초점을 찾는다', async () => {
  const fields = {
    name: '가상 회원',
    email: 'focus@example.com',
    role: 'member',
    status: 'pending',
  };
  const saved = { ...fields, id: '48', version: '1', joinedAt: '2026-12-24' };
  const refresh = Promise.withResolvers<Response>();
  const api = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(
      Response.json({ items: [], total: 0, page: 1, revision: '1' })
    )
    .mockResolvedValueOnce(Response.json(saved))
    .mockReturnValueOnce(refresh.promise);
  Object.assign(globalThis, { __ADMIN_API__: true });
  try {
    renderMembers();
    await screen.findByText('등록된 회원이 없습니다.');
    fireEvent.click(screen.getByRole('button', { name: '회원 등록' }));
    const dialog = await getDialog('회원 등록');
    fireEvent.change(dialog.getByLabelText('이름'), {
      target: { value: fields.name },
    });
    fireEvent.change(dialog.getByLabelText('이메일'), {
      target: { value: fields.email },
    });
    fireEvent.click(dialog.getByRole('button', { name: '등록' }));
    await waitForClose();
    expect(screen.getByRole('button', { name: '회원 등록' })).toHaveFocus();
    refresh.resolve(
      Response.json({ items: [saved], total: 1, page: 1, revision: '2' })
    );
    const row = await screen.findByRole('button', { name: /가상 회원/ });
    expect(row).toHaveFocus();
  } finally {
    api.mockRestore();
    Object.assign(globalThis, { __ADMIN_API__: false });
  }
});

test('저장에 실패해도 수정값을 유지하고 다시 저장할 수 있다', async () => {
  renderMembers('?member=1');
  const dialog = await getDialog();
  const name = dialog.getByLabelText('이름');
  fireEvent.change(name, { target: { value: '김은서' } });
  const setItem = jest
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementationOnce(() => {
      throw new Error('저장 공간 부족');
    });
  try {
    fireEvent.click(dialog.getByRole('button', { name: '저장' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent(
      '저장하지 못했습니다.'
    );
    expect(name).toHaveValue('김은서');
  } finally {
    setItem.mockRestore();
  }
  fireEvent.click(dialog.getByRole('button', { name: '저장' }));
  await waitForClose();
  expect(screen.getByRole('button', { name: /김은서/ })).toBeInTheDocument();
});

test('없는 회원을 열어도 기존 페이지로 돌아갈 수 있다', async () => {
  const { router } = renderMembers('?page=2&member=missing');
  const dialog = await getDialog('회원을 찾을 수 없습니다');
  fireEvent.click(dialog.getByRole('button', { name: '목록으로 돌아가기' }));
  await waitForClose();
  expect(router.state.location.search).toBe('?page=2');
  expect(screen.getByRole('button', { name: /강민서/ })).toBeInTheDocument();
});

test('다른 탭에서 같은 회원을 수정한 경우 기존 입력으로 덮어쓰지 않는다', async () => {
  renderMembers('?member=1');
  const dialog = await getDialog();
  const original = readMembers()[0];
  fireEvent.change(dialog.getByLabelText('역할'), {
    target: { value: 'admin' },
  });
  saveMember({ ...original, name: '김지수' }, original);
  fireEvent.click(dialog.getByRole('button', { name: '저장' }));
  expect(await dialog.findByRole('alert')).toHaveTextContent('다른 탭');
  expect(dialog.getByLabelText('역할')).toHaveValue('admin');
  expect(readMembers()[0]).toMatchObject({
    name: '김지수',
    role: original.role,
  });
});
