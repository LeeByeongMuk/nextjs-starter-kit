import {
  BoardDraftContext,
  createBoardDraft,
  initialWorkspace,
} from '@entities/board';
import { type BoardLayout, defaultBoard } from '@frontend-kit/core/board';
import { jest } from '@jest/globals';
import { AdminRoleContext } from '@shared/api/admin';
import { saveCollection } from '@shared/lib/collection';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

interface Props {
  initial: BoardLayout;
  onChange: (layout: BoardLayout) => void;
  readOnly: boolean;
}

jest.unstable_mockModule('./BoardEditor', () => ({
  default: ({ initial, onChange, readOnly }: Props) =>
    readOnly ? (
      <span>{initial.title} 읽기 전용</span>
    ) : (
      <input
        aria-label="페이지 제목"
        defaultValue={initial.title}
        onChange={event => onChange({ ...initial, title: event.target.value })}
      />
    ),
}));

const { default: PageBuilderView } = await import('./PageBuilderView');
const button = (name: string) => screen.getByRole('button', { name });
const title = () => screen.findByRole('textbox', { name: '페이지 제목' });
const click = (name: string) => fireEvent.click(button(name));
const change = async (value: string) =>
  fireEvent.change(await title(), { target: { value } });
function confirm(name: string) {
  fireEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', { name })
  );
}

function visit(
  role: 'admin' | 'viewer' = 'admin',
  recovery: ReturnType<typeof createBoardDraft> | null = null
) {
  const router = createMemoryRouter([
    { path: '/', Component: PageBuilderView },
    { path: '/exit', element: <p>목록으로 이동</p> },
  ]);
  render(
    <AdminRoleContext.Provider value={role}>
      <BoardDraftContext value={recovery}>
        <RouterProvider router={router} />
      </BoardDraftContext>
    </AdminRoleContext.Provider>
  );
}

function interrupted(version: string, title: string) {
  const recovery = createBoardDraft();
  recovery.start('first');
  const disconnect = recovery.connect({
    version,
    layout: { ...defaultBoard.layout, title },
  });
  recovery.interrupt();
  disconnect();
  recovery.start('first');
  return recovery;
}

test('같은 계정의 미완성 입력을 복구한 뒤 수정한 내용만 저장한다', async () => {
  const recovery = interrupted('initial', '');
  visit('admin', recovery);
  expect(await title()).toHaveValue('');
  expect(screen.getByText(/편집하던 내용을 복구/)).toBeVisible();
  expect(button('임시 저장')).toBeDisabled();
  expect(recovery.read()).toBeUndefined();
  await change('새 제목');
  click('임시 저장');
  await screen.findByText('초안을 저장했습니다.');
  recovery.interrupt();
  expect(recovery.read()).toBeUndefined();
});

test('복구할 입력이 오래된 버전이면 덮어쓰지 않고 원문을 보여 준다', async () => {
  visit('admin', interrupted('old', '내 변경'));
  expect(await title()).toHaveValue('내 변경');
  expect(screen.getByRole('alert')).toHaveTextContent('다른 곳에서');
  expect(button('임시 저장')).toBeDisabled();
  expect(button('게시')).toBeDisabled();
  click('최신 구성');
  confirm('불러오기');
  await waitFor(() =>
    expect(screen.getByRole('textbox')).toHaveValue('공지 홈')
  );
});

test('다른 계정으로 로그인하거나 로그아웃하면 복구본을 비운다', () => {
  for (const next of ['second', undefined]) {
    const recovery = interrupted('initial', '이전 계정');
    expect(recovery.read()?.layout.title).toBe('이전 계정');
    recovery.start(next);
    recovery.start('first');
    expect(recovery.read()).toBeUndefined();
  }
});

test('이미 반영된 입력을 복구할 때는 최신 버전으로 다음 편집을 저장한다', async () => {
  visit('admin', interrupted('old', '공지 홈'));
  await change('다음 변경');
  click('임시 저장');
  expect(await screen.findByText('초안을 저장했습니다.')).toBeVisible();
});

test('게시 확인 중인 편집기에만 실행 취소와 다시 실행을 막는다', async () => {
  visit();
  const field = await title();
  const edit = (inputType: string) =>
    fireEvent(
      field,
      new InputEvent('beforeinput', {
        bubbles: true,
        cancelable: true,
        inputType,
      })
    );
  await change('검토한 구성');
  expect(edit('historyUndo')).toBe(true);
  click('게시');
  expect(edit('historyUndo')).toBe(false);
  expect(edit('historyRedo')).toBe(false);
  confirm('취소');
  expect(edit('historyUndo')).toBe(true);
  expect(edit('historyRedo')).toBe(true);
});

test('확인한 내용과 다른 입력은 게시하지 않는다', async () => {
  visit();
  await change('검토한 구성');
  click('게시');
  fireEvent.change(screen.getByLabelText('페이지 제목'), {
    target: { value: '다른 구성' },
  });
  confirm('게시하기');
  expect(await screen.findByRole('alert')).toHaveTextContent(
    '게시할 내용이 바뀌었습니다.'
  );
  expect(screen.getByText(/현재 게시본 0/)).toBeVisible();
});

const published = {
  ...defaultBoard,
  notices: { page: 1, total: 0, items: [] },
};

afterEach(() => {
  Object.assign(globalThis, { __ADMIN_API__: false });
  jest.restoreAllMocks();
});

test('로컬 초안을 검증하고 게시 확인과 복원 후 두 버전을 분리한다', async () => {
  visit();
  expect(await title()).toHaveValue('공지 홈');
  expect(button('임시 저장')).toBeDisabled();
  await change('  ');
  expect(button('게시')).toBeDisabled();
  expect(screen.getByRole('alert')).toHaveTextContent('페이지 제목');
  await change('운영 소식');
  click('임시 저장');
  expect(await screen.findByText('초안을 저장했습니다.')).toBeVisible();
  click('게시');
  expect(screen.getByRole('alertdialog')).toHaveTextContent('이 브라우저');
  confirm('취소');
  expect(screen.queryByRole('button', { name: '버전 1 복원' })).toBeNull();
  click('게시');
  confirm('게시하기');
  await screen.findByText('구성을 게시했습니다.');
  click('버전 0 복원');
  confirm('초안으로 복원');
  await screen.findByText(/초안으로 복원했습니다/);
  expect(await title()).toHaveValue('공지 홈');
  expect(button('버전 1 복원')).toBeEnabled();
  expect(button('게시')).toBeEnabled();
});

test('다른 탭의 저장을 덮어쓰지 않고 확인 후 최신 구성을 읽는다', async () => {
  visit();
  await change('내 변경');
  saveCollection('board', [
    {
      ...initialWorkspace('changed'),
      draft: { ...defaultBoard.layout, title: '다른 곳의 초안' },
    },
  ]);
  click('임시 저장');
  expect(await screen.findByRole('alert')).toHaveTextContent('다른 곳에서');
  expect(await title()).toHaveValue('내 변경');
  expect(button('게시')).toBeDisabled();
  click('최신 구성');
  confirm('취소');
  expect(await title()).toHaveValue('내 변경');
  click('최신 구성');
  confirm('불러오기');
  expect(await title()).toHaveValue('다른 곳의 초안');
});

test('손상된 로컬 데이터를 지우지 않고 다시 읽고 저장 실패 시 입력을 보존한다', async () => {
  saveCollection('board', [{ broken: true }]);
  visit();
  expect(await screen.findByRole('alert')).toHaveTextContent('열지 못했습니다');
  expect(localStorage.length).toBe(1);
  saveCollection('board', [initialWorkspace()]);
  click('다시 시도');
  await change('공간 부족');
  jest.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new Error('저장 실패');
  });
  click('임시 저장');
  expect(await screen.findByRole('alert')).toHaveTextContent('저장 공간');
  expect(await title()).toHaveValue('공간 부족');
  click('임시 저장');
  await screen.findByText('초안을 저장했습니다.');
});

test('서버 조회 전용 계정은 편집 API 요청이나 저장 동작을 만들지 않는다', async () => {
  Object.assign(globalThis, { __ADMIN_API__: true });
  const fetch = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(Response.json(published));
  visit('viewer');
  expect(await screen.findByText('공지 홈 읽기 전용')).toBeVisible();
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/api/board']);
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.queryByRole('button', { name: '게시' })).toBeNull();
});

test('서버 응답의 버전을 다음 변경에 사용하고 네트워크 오류와 충돌을 구분한다', async () => {
  Object.assign(globalThis, { __ADMIN_API__: true });
  const fetch = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json(initialWorkspace('first')))
    .mockResolvedValueOnce(Response.json(published))
    .mockResolvedValueOnce(
      Response.json({
        ...initialWorkspace('second'),
        draft: { ...defaultBoard.layout, title: '새 화면' },
      })
    )
    .mockRejectedValueOnce(new Error('network'))
    .mockResolvedValueOnce(
      Response.json({ code: 'conflict' }, { status: 409 })
    );
  visit();
  await change('새 화면');
  click('임시 저장');
  await screen.findByText('초안을 저장했습니다.');
  click('게시');
  confirm('게시하기');
  expect(await screen.findByRole('alert')).toHaveTextContent('연결을 확인');
  await waitFor(() => expect(button('게시')).toBeEnabled());
  click('게시');
  confirm('게시하기');
  await screen.findByText(/다른 곳에서 구성이/);
  expect(JSON.parse(String(fetch.mock.calls.at(-1)?.[1]?.body))).toMatchObject({
    version: 'second',
    action: 'publish',
    layout: { title: '새 화면' },
  });
});
