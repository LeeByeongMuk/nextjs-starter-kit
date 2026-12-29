import { randomUUID } from 'node:crypto';
import { BroadcastChannel as TabChannel } from 'node:worker_threads';

import { sampleMembers } from '@entities/member';
import { samplePosts } from '@entities/post';
import { jest } from '@jest/globals';
import { requestAdmin } from '@shared/api/admin';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { routes } from './routes';

const originalChannel = globalThis.BroadcastChannel;
const fetchApi = jest.fn<typeof fetch>();
const anonymous = { authenticated: false, expiresAt: null };

beforeAll(async () => {
  await import('@views/post-editor');
  await import('@views/members');
  await import('@views/posts');
  Object.assign(globalThis, {
    __ADMIN_API__: true,
    BroadcastChannel: TabChannel,
  });
});

beforeEach(() => {
  jest.spyOn(globalThis, 'fetch').mockImplementation(fetchApi);
});

afterEach(() => {
  Object.assign(globalThis, { BroadcastChannel: TabChannel });
  jest.restoreAllMocks();
  jest.useRealTimers();
  fetchApi.mockReset();
});

afterAll(() => {
  Object.assign(globalThis, {
    __ADMIN_API__: false,
    BroadcastChannel: originalChannel,
  });
});

function visit(path = '/posts/new?sort=-updatedAt') {
  const router = createMemoryRouter(routes, {
    initialEntries: [path],
  });
  render(<RouterProvider router={router} />);
  return router;
}

function authenticated(duration = 60000) {
  return Response.json({
    authenticated: true,
    role: 'admin',
    expiresAt: Date.now() + duration,
  });
}

function viewer() {
  return Response.json({
    authenticated: true,
    role: 'viewer',
    expiresAt: Date.now() + 60000,
  });
}

function list(items: unknown[]) {
  return Response.json({ items, total: items.length, page: 1, revision: '1' });
}

test.each(['editor', undefined])(
  '서버 역할이 잘못되면 관리 화면을 열지 않는다 (%s)',
  async role => {
    fetchApi.mockResolvedValueOnce(
      Response.json({
        authenticated: true,
        role,
        expiresAt: Date.now() + 60000,
      })
    );
    visit();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '로그인 상태를 확인하지 못했습니다'
    );
    expect(screen.queryByRole('navigation')).toBeNull();
  }
);

test('읽기 전용 회원 목록은 등록 주소로 접근해도 상세 정보만 보여 준다', async () => {
  const member = { ...sampleMembers[0], role: 'admin', version: randomUUID() };
  fetchApi
    .mockResolvedValueOnce(viewer())
    .mockResolvedValueOnce(list([member]))
    .mockResolvedValueOnce(Response.json(member));
  visit('/members?member=new');
  const button = await screen.findByRole('button', {
    name: new RegExp(member.name),
  });
  expect(screen.getByRole('complementary')).toHaveTextContent('읽기 전용');
  expect(screen.queryByRole('button', { name: '회원 등록' })).toBeNull();
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(button);
  const details = within(
    await screen.findByRole('dialog', { name: '회원 상세' })
  );
  expect(details.getByText(member.email)).toBeInTheDocument();
  expect(details.getByText('관리자')).toBeInTheDocument();
  expect(details.queryByRole('textbox')).toBeNull();
  expect(details.queryByRole('button', { name: '저장' })).toBeNull();
  fireEvent.click(details.getByRole('button', { name: '닫기' }));
  await waitFor(() => expect(button).toHaveFocus());
});

test('읽기 전용 게시글 작성·수정 주소는 검색 조건을 유지한 목록·상세로 이동한다', async () => {
  const post = { ...samplePosts[0], version: randomUUID() };
  fetchApi
    .mockResolvedValueOnce(viewer())
    .mockImplementation(async path =>
      String(path).startsWith('/api/posts?')
        ? list([post])
        : Response.json(post)
    );
  const router = visit();
  await screen.findByRole('button', { name: new RegExp(post.title) });
  expect(router.state.location).toMatchObject({
    pathname: '/posts',
    search: '?sort=-updatedAt',
  });
  expect(screen.queryByRole('link', { name: '게시글 작성' })).toBeNull();
  await act(async () => {
    await router.navigate('/posts/' + post.id + '/edit?sort=-updatedAt');
  });
  const details = within(
    await screen.findByRole('dialog', { name: post.title })
  );
  expect(router.state.location).toMatchObject({
    pathname: '/posts',
    search: '?sort=-updatedAt&post=' + post.id,
  });
  expect(details.getByRole('region', { name: '본문' })).toBeInTheDocument();
  expect(details.queryByRole('link', { name: '수정' })).toBeNull();
  expect(details.queryByRole('button', { name: '삭제' })).toBeNull();
  expect(
    fetchApi.mock.calls.every(
      ([, options]) => !options?.method || options.method === 'GET'
    )
  ).toBe(true);
});

test('세션 조회를 재시도하고 로그인한 뒤에만 원래 작성 화면을 열고 로그아웃을 확인한다', async () => {
  const broadcast = jest.spyOn(TabChannel.prototype, 'postMessage');
  const expiresAt = Date.now() + 60000;
  fetchApi
    .mockResolvedValueOnce(Response.json({ authenticated: true }))
    .mockResolvedValueOnce(Response.json(anonymous))
    .mockResolvedValueOnce(
      Response.json({ authenticated: true, role: 'admin', expiresAt })
    )
    .mockResolvedValueOnce(Response.json(anonymous));
  const router = visit();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    '로그인 상태를 확인하지 못했습니다'
  );
  expect(screen.queryByRole('navigation')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
  const password = await screen.findByLabelText('비밀번호');
  expect(password).toHaveAttribute('type', 'password');
  expect(screen.queryByRole('heading', { name: '게시글 작성' })).toBeNull();
  fireEvent.change(password, { target: { value: 'example' } });
  fireEvent.click(screen.getByRole('button', { name: '로그인' }));
  await screen.findByRole('heading', { name: '게시글 작성' });
  expect(router.state.location).toMatchObject({
    pathname: '/posts/new',
    search: '?sort=-updatedAt',
  });
  expect(fetchApi).toHaveBeenCalledWith(
    '/api/session',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ password: 'example' }),
    })
  );
  expect(screen.queryByText('예제 초기화')).toBeNull();
  const logout = screen.getByRole('button', { name: '로그아웃' });
  fireEvent.click(logout);
  const dialog = screen.getByRole('alertdialog');
  expect(dialog).toHaveTextContent('저장하지 않은 내용은 사라집니다');
  fireEvent.click(within(dialog).getByRole('button', { name: '취소' }));
  expect(fetchApi).toHaveBeenCalledTimes(3);
  fireEvent.click(logout);
  fireEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', {
      name: '로그아웃',
    })
  );
  await screen.findByText('로그아웃했습니다.');
  expect(fetchApi).toHaveBeenLastCalledWith(
    '/api/session',
    expect.objectContaining({ method: 'DELETE' })
  );
  expect(screen.queryByRole('navigation')).toBeNull();
  expect(localStorage.length).toBe(0);
  expect(broadcast).toHaveBeenCalledWith({
    type: 'logout',
    expiresAt,
    recheck: true,
  });
});

test('빈 값은 전송하지 않고 인증 실패와 요청 제한을 구분한다', async () => {
  fetchApi
    .mockResolvedValueOnce(Response.json(anonymous))
    .mockResolvedValueOnce(Response.json({}, { status: 401 }))
    .mockResolvedValueOnce(Response.json({}, { status: 429 }));
  visit();
  const submit = await screen.findByRole('button', { name: '로그인' });
  fireEvent.click(submit);
  await screen.findByText('비밀번호를 입력해 주세요.');
  expect(fetchApi).toHaveBeenCalledTimes(1);
  const input = screen.getByLabelText('비밀번호');
  fireEvent.change(input, { target: { value: 'example' } });
  fireEvent.click(submit);
  await screen.findByText('비밀번호가 일치하지 않습니다.');
  expect(input).toHaveFocus();
  expect(input).toHaveValue('');
  fireEvent.change(input, { target: { value: 'example' } });
  fireEvent.click(submit);
  await screen.findByText(/로그인 시도 횟수를 초과했습니다/);
  expect(screen.queryByRole('navigation')).toBeNull();
});

test.each(['로그인', '저장'])(
  '%s 응답 전 다시 제출해도 입력과 버튼을 잠그고 실패 후 재시도를 허용한다',
  async operation => {
    const signingIn = operation === '로그인';
    const delayed = Promise.withResolvers<Response>();
    fetchApi
      .mockResolvedValueOnce(
        signingIn ? Response.json(anonymous) : authenticated()
      )
      .mockReturnValueOnce(delayed.promise)
      .mockResolvedValueOnce(Response.json({}, { status: 503 }));
    visit();
    const field = await screen.findByLabelText(signingIn ? '비밀번호' : '제목');
    const save = screen.getByRole('button', { name: operation });
    const input = () =>
      fireEvent.change(field, {
        target: { value: signingIn ? 'example' : '새 글' },
      });
    input();
    if (!signingIn)
      fireEvent.change(screen.getByLabelText('본문'), {
        target: { value: '작성한 본문' },
      });
    fireEvent.click(save);
    await waitFor(() => expect(fetchApi).toHaveBeenCalledTimes(2));
    const form = field.closest('form');
    if (!form) throw new Error('입력 폼이 없습니다.');
    await act(async () => {
      fireEvent.submit(form);
    });
    expect(fetchApi).toHaveBeenCalledTimes(2);
    expect(field).toHaveAttribute('readonly');
    expect(save).toBeDisabled();
    if (!signingIn)
      expect(screen.getByLabelText('본문')).toHaveAttribute('readonly');

    await act(async () => delayed.resolve(Response.json({}, { status: 503 })));
    await screen.findByRole('alert');
    expect(field).not.toHaveAttribute('readonly');
    expect(save).toBeEnabled();
    if (signingIn) input();
    else expect(screen.getByLabelText('본문')).toHaveValue('작성한 본문');
    fireEvent.click(save);
    await waitFor(() => expect(fetchApi).toHaveBeenCalledTimes(3));
  }
);

test('세션이 남아 있어도 목록 요청이 거절되면 관리 화면을 닫는다', async () => {
  fetchApi
    .mockResolvedValueOnce(authenticated())
    .mockResolvedValueOnce(Response.json({}, { status: 401 }));
  visit();
  await screen.findByRole('navigation');
  await act(async () => {
    await expect(requestAdmin('/members')).rejects.toMatchObject({
      status: 401,
    });
  });
  expect(screen.getByRole('alert')).toHaveTextContent(
    '로그인 시간이 만료되었습니다'
  );
  expect(screen.queryByRole('navigation')).toBeNull();
});

test.each([true, false])(
  '재인증한 운영자 범위가 일치할 때만 미완성 초안을 복원한다 (일치 %s)',
  async same => {
    const draftScope = randomUUID();
    const status = {
      authenticated: true,
      role: 'admin',
      expiresAt: Date.now() + 60000,
      draftScope,
    };
    fetchApi
      .mockResolvedValueOnce(Response.json(status))
      .mockResolvedValueOnce(Response.json({}, { status: 401 }))
      .mockResolvedValueOnce(
        Response.json({
          ...status,
          draftScope: same ? draftScope : randomUUID(),
        })
      );
    visit();
    fireEvent.change(await screen.findByLabelText('제목'), {
      target: { value: '미완성 초안' },
    });
    await act(async () => {
      await expect(requestAdmin('/members')).rejects.toMatchObject({
        status: 401,
      });
    });
    expect(screen.queryByLabelText('제목')).toBeNull();
    expect(localStorage.length + sessionStorage.length).toBe(0);
    fireEvent.change(screen.getByLabelText('비밀번호'), {
      target: { value: 'example' },
    });
    fireEvent.click(screen.getByRole('button', { name: '로그인' }));
    expect(await screen.findByLabelText('제목')).toHaveValue(
      same ? '미완성 초안' : ''
    );
  }
);

test.each(['같은 글', '다른 글', '다른 운영자'])(
  '원글이 없을 때 같은 운영자와 글에만 읽기 전용 초안을 표시한다 (%s)',
  async target => {
    const status = {
      authenticated: true,
      role: 'admin',
      expiresAt: Date.now() + 60000,
      draftScope: randomUUID(),
    };
    const item = { ...samplePosts[0], version: randomUUID() };
    fetchApi
      .mockResolvedValueOnce(Response.json(status))
      .mockResolvedValueOnce(Response.json(item))
      .mockResolvedValueOnce(Response.json({}, { status: 401 }))
      .mockResolvedValueOnce(
        Response.json(
          target === '다른 운영자'
            ? { ...status, draftScope: randomUUID() }
            : status
        )
      )
      .mockResolvedValueOnce(Response.json({}, { status: 404 }));
    const router = visit('/posts/' + item.id + '/edit');
    fireEvent.change(await screen.findByLabelText('본문'), {
      target: { value: '보관한 편집 내용' },
    });
    await act(async () => {
      await expect(requestAdmin('/members')).rejects.toMatchObject({
        status: 401,
      });
    });
    expect(screen.queryByDisplayValue('보관한 편집 내용')).toBeNull();
    if (target === '다른 글') {
      await act(async () => {
        await router.navigate('/posts/another/edit');
      });
    }
    fireEvent.change(screen.getByLabelText('비밀번호'), {
      target: { value: 'example' },
    });
    fireEvent.click(screen.getByRole('button', { name: '로그인' }));
    await screen.findByText('게시글을 찾을 수 없습니다');
    const body = screen.queryByDisplayValue('보관한 편집 내용');
    if (target === '같은 글') expect(body).toHaveAttribute('readonly');
    else expect(body).toBeNull();
  }
);

test('요청이 없어도 절대 만료 시각이 지나면 로그인 화면으로 돌아온다', async () => {
  jest.useFakeTimers();
  fetchApi.mockResolvedValueOnce(authenticated(5000));
  visit();
  await screen.findByRole('navigation');
  act(() => jest.advanceTimersByTime(5000));
  expect(screen.getByRole('alert')).toHaveTextContent(
    '로그인 시간이 만료되었습니다'
  );
  expect(screen.queryByRole('navigation')).toBeNull();
});

test('다른 탭에서 로그아웃하면 현재 탭도 관리 화면을 닫는다', async () => {
  const expiresAt = Date.now() + 60000;
  fetchApi.mockResolvedValueOnce(
    Response.json({ authenticated: true, role: 'admin', expiresAt })
  );
  visit();
  await screen.findByRole('navigation');
  const tab = new TabChannel('frontend-kit.admin.session');
  tab.postMessage({ type: 'logout', expiresAt });
  tab.close();
  await screen.findByText('로그아웃했습니다.');
  expect(screen.queryByRole('navigation')).toBeNull();
});

test('뒤로 가기 캐시에 관리 화면을 남기지 않고 복원 때 세션을 다시 확인한다', async () => {
  fetchApi
    .mockResolvedValueOnce(authenticated())
    .mockResolvedValueOnce(Response.json(anonymous));
  visit();
  await screen.findByRole('navigation');
  fireEvent(window, new PageTransitionEvent('pagehide', { persisted: true }));
  expect(screen.queryByRole('navigation')).toBeNull();
  fireEvent(window, new PageTransitionEvent('pageshow', { persisted: true }));
  await screen.findByLabelText('비밀번호');
  expect(fetchApi).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole('navigation')).toBeNull();
});

test('이전 세션 재확인이 먼저 끝나도 직접 로그아웃한 세션을 다른 탭에 알린다', async () => {
  const broadcast = jest.spyOn(TabChannel.prototype, 'postMessage');
  const expiresAt = Date.now() + 60000;
  const previous = Promise.withResolvers<Response>();
  const current = Promise.withResolvers<Response>();
  fetchApi
    .mockResolvedValueOnce(
      Response.json({ authenticated: true, role: 'admin', expiresAt })
    )
    .mockReturnValueOnce(previous.promise)
    .mockReturnValueOnce(current.promise);
  visit();
  const logout = await screen.findByRole('button', { name: '로그아웃' });
  const tab = new TabChannel('frontend-kit.admin.session');
  tab.postMessage({ type: 'logout', expiresAt: expiresAt - 1000 });
  tab.close();
  await waitFor(() => expect(fetchApi).toHaveBeenCalledTimes(2));
  fireEvent.click(logout);
  fireEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', {
      name: '로그아웃',
    })
  );
  const signal = fetchApi.mock.calls[2][1]?.signal;
  previous.resolve(Response.json(anonymous));
  await screen.findByText('로그아웃했습니다.');
  expect(signal?.aborted).toBe(false);
  await act(async () => {
    current.resolve(
      Response.json({ ...anonymous, revokedExpiresAt: expiresAt })
    );
    await current.promise;
  });
  expect(broadcast).toHaveBeenLastCalledWith({
    type: 'logout',
    expiresAt,
    recheck: false,
  });
});

test.each(['401', '절대 만료'])(
  '로그아웃 도중 %s 후 다시 로그인하면 늦은 응답이 새 편집을 닫지 않는다',
  async reason => {
    jest.useFakeTimers();
    const broadcast = jest.spyOn(TabChannel.prototype, 'postMessage');
    const delayed = Promise.withResolvers<Response>();
    const expiresAt = Date.now() + 5000;
    fetchApi
      .mockResolvedValueOnce(
        Response.json({ authenticated: true, role: 'admin', expiresAt })
      )
      .mockReturnValueOnce(delayed.promise);
    visit();
    fireEvent.click(await screen.findByRole('button', { name: '로그아웃' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: '로그아웃',
      })
    );
    const signal = fetchApi.mock.calls[1][1]?.signal;
    if (reason === '401') {
      fetchApi.mockResolvedValueOnce(Response.json({}, { status: 401 }));
      await act(async () => {
        await expect(requestAdmin('/posts')).rejects.toMatchObject({
          status: 401,
        });
      });
    } else {
      act(() => jest.advanceTimersByTime(5000));
    }
    expect(signal?.aborted).toBe(false);
    expect(broadcast).toHaveBeenCalledWith({
      type: 'logout',
      expiresAt,
      recheck: true,
    });
    expect(screen.queryByRole('navigation')).toBeNull();
    fetchApi.mockResolvedValueOnce(authenticated());
    fireEvent.change(screen.getByLabelText('비밀번호'), {
      target: { value: 'example' },
    });
    fireEvent.click(screen.getByRole('button', { name: '로그인' }));
    fireEvent.change(await screen.findByLabelText('제목'), {
      target: { value: '새 초안' },
    });
    await act(async () => {
      delayed.resolve(
        Response.json({ ...anonymous, revokedExpiresAt: expiresAt + 1 })
      );
      await delayed.promise;
    });
    expect(screen.getByLabelText('제목')).toHaveValue('새 초안');
    expect(broadcast).toHaveBeenCalledTimes(3);
    expect(broadcast).toHaveBeenNthCalledWith(2, {
      type: 'login',
      role: 'admin',
      expiresAt: expect.any(Number),
    });
    expect(broadcast).toHaveBeenLastCalledWith({
      type: 'logout',
      expiresAt: expiresAt + 1,
      recheck: false,
    });
  }
);

function listenForLogout() {
  let notify: (event: MessageEvent) => void = () => {
    throw new Error('채널 없음');
  };
  class Channel {
    set onmessage(listener: (event: MessageEvent) => void) {
      notify = listener;
    }
    close = jest.fn();
    postMessage = jest.fn();
  }
  Object.assign(globalThis, { BroadcastChannel: Channel });
  return (expiresAt: number, recheck = false, role?: 'admin' | 'viewer') =>
    notify(
      new MessageEvent('message', {
        data: { type: role ? 'login' : 'logout', expiresAt, recheck, role },
      })
    );
}

test.each([true, false])(
  '다른 탭에서 관리자로 다시 로그인하면 같은 서버에서만 편집을 이어간다 (동일 %s)',
  async same => {
    const notify = listenForLogout();
    const expiresAt = Date.now() + 60000;
    const current = {
      authenticated: true,
      role: 'admin',
      expiresAt,
      draftScope: randomUUID(),
    };
    const next = {
      ...current,
      expiresAt: expiresAt + 1,
      draftScope: same ? current.draftScope : randomUUID(),
    };
    fetchApi
      .mockResolvedValueOnce(Response.json(current))
      .mockResolvedValueOnce(Response.json(next));
    visit();
    fireEvent.change(await screen.findByLabelText('제목'), {
      target: { value: '이전 서버의 공지' },
    });
    await act(async () => notify(next.expiresAt, false, 'admin'));
    expect(fetchApi).toHaveBeenCalledTimes(2);
    if (same) {
      expect(screen.getByLabelText('제목')).toHaveValue('이전 서버의 공지');
      return;
    }
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '서버가 바뀌었습니다'
    );
    expect(screen.queryByLabelText('제목')).toBeNull();
    fetchApi.mockResolvedValueOnce(Response.json(next));
    fireEvent.change(screen.getByLabelText('비밀번호'), {
      target: { value: 'example' },
    });
    fireEvent.click(screen.getByRole('button', { name: '로그인' }));
    expect(await screen.findByLabelText('제목')).toHaveValue('');
    expect(screen.queryByDisplayValue('이전 서버의 공지')).toBeNull();
  }
);

test('다른 탭의 권한 전환은 작성 화면을 닫고 조회 세션에 초안을 복구하지 않는다', async () => {
  const notify = listenForLogout();
  const expiresAt = Date.now() + 60000;
  const status = {
    authenticated: true,
    role: 'admin',
    expiresAt,
    draftScope: randomUUID(),
  };
  fetchApi
    .mockResolvedValueOnce(Response.json(status))
    .mockResolvedValueOnce(
      Response.json({ ...status, expiresAt: expiresAt + 1 })
    )
    .mockResolvedValueOnce(
      Response.json({ ...status, role: 'viewer', expiresAt: expiresAt + 2 })
    )
    .mockResolvedValueOnce(list([]));
  visit();
  const title = await screen.findByLabelText('제목');
  fireEvent.change(title, { target: { value: '이전 관리자 초안' } });
  await act(async () => notify(expiresAt + 1, false, 'admin'));
  expect(title).toHaveValue('이전 관리자 초안');
  act(() => notify(expiresAt + 2, false, 'viewer'));
  expect(screen.getByRole('alert')).toHaveTextContent(
    '로그인 권한이 바뀌었습니다'
  );
  expect(screen.queryByLabelText('제목')).toBeNull();
  fireEvent.change(screen.getByLabelText('비밀번호'), {
    target: { value: 'example' },
  });
  fireEvent.click(screen.getByRole('button', { name: '로그인' }));
  await screen.findByRole('heading', { name: '게시글 관리' });
  expect(screen.queryByDisplayValue('이전 관리자 초안')).toBeNull();
  expect(screen.queryByRole('region', { name: '중단된 초안' })).toBeNull();
  expect(localStorage.length + sessionStorage.length).toBe(0);
});

test('조회 전용 로그인 응답을 기다리는 중 다른 탭에서 관리자로 전환해도 편집기를 열지 않는다', async () => {
  const notify = listenForLogout();
  const delayed = Promise.withResolvers<Response>();
  fetchApi
    .mockResolvedValueOnce(Response.json(anonymous))
    .mockReturnValueOnce(delayed.promise)
    .mockResolvedValueOnce(authenticated());
  visit();
  fireEvent.change(await screen.findByLabelText('비밀번호'), {
    target: { value: 'example' },
  });
  fireEvent.click(screen.getByRole('button', { name: '로그인' }));
  await screen.findByRole('button', { name: '로그인 중…' });
  await act(async () => {
    notify(Date.now() + 60000, false, 'admin');
    delayed.resolve(viewer());
    await delayed.promise;
  });
  expect(await screen.findByRole('alert')).toHaveTextContent(
    '로그인 권한이 바뀌었습니다'
  );
  expect(screen.queryByLabelText('제목')).toBeNull();
  expect(screen.getByLabelText('비밀번호')).toHaveValue('');
  expect(fetchApi).toHaveBeenCalledTimes(3);
});

test.each(['다시 포커스', '쓰기 거절'])(
  '탭 알림 없이 권한 변경을 알아도 편집 화면을 닫는다 (%s)',
  async reason => {
    Object.assign(globalThis, { BroadcastChannel: undefined });
    fetchApi.mockResolvedValueOnce(authenticated());
    visit();
    await screen.findByLabelText('제목');
    if (reason === '다시 포커스') {
      fetchApi.mockResolvedValueOnce(viewer());
      fireEvent.focus(window);
    } else {
      fetchApi.mockResolvedValueOnce(
        Response.json({ code: 'forbidden' }, { status: 403 })
      );
      await act(async () => {
        await expect(
          requestAdmin('/posts', { method: 'POST' })
        ).rejects.toMatchObject({ status: 403 });
      });
    }
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '로그인 권한이 바뀌었습니다'
    );
    expect(screen.queryByLabelText('제목')).toBeNull();
  }
);

test.each([true, false])(
  '조회 응답 전 수신한 탭 로그아웃을 같은 세션에만 적용한다 (일치 %s)',
  async same => {
    const notify = listenForLogout();
    const delayed = Promise.withResolvers<Response>();
    const expiresAt = Date.now() + 60000;
    fetchApi.mockReturnValueOnce(delayed.promise);
    visit();
    await screen.findByText('로그인 상태를 확인하고 있습니다.');
    const revoked = same ? expiresAt : expiresAt - 1000;
    notify(revoked);
    delayed.resolve(
      Response.json({ authenticated: true, role: 'admin', expiresAt })
    );
    if (same) {
      await screen.findByText('로그아웃했습니다.');
      expect(screen.queryByRole('navigation')).toBeNull();
    } else {
      await screen.findByRole('navigation');
      fetchApi.mockResolvedValueOnce(
        Response.json({ authenticated: true, role: 'admin', expiresAt })
      );
      await act(async () => notify(revoked));
      expect(fetchApi).toHaveBeenCalledTimes(2);
      expect(screen.getByRole('navigation')).toBeInTheDocument();
    }
  }
);

test.each(['조회', '로그인'])(
  '%s 도중 종료 시각이 불확실한 알림을 받으면 서버 확인 전에는 관리 화면을 열지 않는다',
  async action => {
    const notify = listenForLogout();
    const delayed = Promise.withResolvers<Response>();
    const confirmed = Promise.withResolvers<Response>();
    const expiresAt = Date.now() + 60000;
    const status = { authenticated: true, role: 'admin', expiresAt };
    if (action === '로그인')
      fetchApi.mockResolvedValueOnce(Response.json(anonymous));
    fetchApi
      .mockReturnValueOnce(delayed.promise)
      .mockReturnValueOnce(confirmed.promise);
    visit();
    if (action === '로그인') {
      fireEvent.change(await screen.findByLabelText('비밀번호'), {
        target: { value: 'example' },
      });
      fireEvent.click(screen.getByRole('button', { name: '로그인' }));
      await screen.findByRole('button', { name: '로그인 중…' });
    } else await screen.findByText('로그인 상태를 확인하고 있습니다.');
    await act(async () => {
      notify(expiresAt - 1000, true);
      delayed.resolve(Response.json(status));
      await delayed.promise;
    });
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(fetchApi).toHaveBeenCalledTimes(action === '로그인' ? 3 : 2);
    if (action === '로그인') {
      confirmed.resolve(Response.json(anonymous));
      await screen.findByText('로그아웃했습니다.');
      expect(screen.queryByRole('navigation')).toBeNull();
    } else {
      confirmed.resolve(Response.json(status));
      await screen.findByRole('navigation');
    }
  }
);

test.each([true, false])(
  '종료 시각이 불확실한 알림만 한 번 재조회하고 유효한 편집 화면을 유지한다 (재확인 %s)',
  async recheck => {
    const notify = listenForLogout();
    const status = {
      authenticated: true,
      role: 'admin',
      expiresAt: Date.now() + 60000,
    };
    fetchApi
      .mockResolvedValueOnce(Response.json(status))
      .mockRejectedValueOnce(new TypeError('조회 중단'))
      .mockResolvedValueOnce(Response.json(status));
    visit();
    const title = await screen.findByLabelText('제목');
    fireEvent.change(title, { target: { value: '편집 계속' } });
    await act(async () => notify(status.expiresAt - 1000, recheck));
    expect(fetchApi).toHaveBeenCalledTimes(recheck ? 3 : 2);
    expect(screen.getByLabelText('제목')).toBe(title);
    expect(title).toHaveValue('편집 계속');
  }
);

test.each([true, false])(
  '불확실한 종료를 확인할 때 다른 인증 세션으로 바뀐 화면만 닫는다 (변경 %s)',
  async changed => {
    const notify = listenForLogout();
    const expiresAt = Date.now() + 60000;
    const status = {
      authenticated: true,
      role: 'admin',
      expiresAt,
      draftScope: randomUUID(),
    };
    const fresh = { ...status, expiresAt: expiresAt + 1000 };
    fetchApi
      .mockResolvedValueOnce(Response.json(status))
      .mockResolvedValueOnce(Response.json(changed ? fresh : status))
      .mockResolvedValueOnce(Response.json(fresh));
    visit();
    fireEvent.change(await screen.findByLabelText('본문'), {
      target: { value: '확인하던 초안' },
    });
    await act(async () => notify(expiresAt - 1000, true));
    if (changed) {
      await screen.findByText('로그아웃했습니다.');
      expect(screen.queryByLabelText('본문')).toBeNull();
      fireEvent.change(screen.getByLabelText('비밀번호'), {
        target: { value: 'example' },
      });
      fireEvent.click(screen.getByRole('button', { name: '로그인' }));
    }
    expect(await screen.findByLabelText('본문')).toHaveValue('확인하던 초안');
  }
);

test('종료 확인이 계속 실패하면 관리 화면을 닫고 수동 재시도 후 초안을 복원한다', async () => {
  const notify = listenForLogout();
  const status = {
    authenticated: true,
    role: 'admin',
    expiresAt: Date.now() + 60000,
    draftScope: randomUUID(),
  };
  fetchApi
    .mockResolvedValueOnce(Response.json(status))
    .mockRejectedValueOnce(new TypeError('조회 중단'))
    .mockRejectedValueOnce(new TypeError('재조회 중단'))
    .mockResolvedValueOnce(Response.json(status));
  visit();
  fireEvent.change(await screen.findByLabelText('제목'), {
    target: { value: '연결 전 초안' },
  });
  await act(async () => notify(status.expiresAt - 1000, true));
  expect(fetchApi).toHaveBeenCalledTimes(3);
  expect(screen.queryByRole('navigation')).toBeNull();
  expect(screen.queryByLabelText('제목')).toBeNull();
  expect(screen.getByRole('alert')).toHaveTextContent(
    '로그인 상태를 확인하지 못했습니다'
  );
  fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByLabelText('제목')).toHaveValue('연결 전 초안');
});

test('BroadcastChannel을 지원하지 않아도 현재 탭은 로그아웃한다', async () => {
  Object.assign(globalThis, { BroadcastChannel: undefined });
  fetchApi
    .mockResolvedValueOnce(authenticated())
    .mockResolvedValueOnce(Response.json(anonymous));
  visit();
  fireEvent.click(await screen.findByRole('button', { name: '로그아웃' }));
  fireEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', {
      name: '로그아웃',
    })
  );
  await screen.findByText('로그아웃했습니다.');
  expect(screen.queryByRole('navigation')).toBeNull();
});
