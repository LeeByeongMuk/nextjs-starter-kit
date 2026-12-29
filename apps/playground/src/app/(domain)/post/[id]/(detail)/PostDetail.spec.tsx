import PostList from '@app/(domain)/post/(list)/page';
import PostDetail from '@app/(domain)/post/[id]/(detail)/page';
import { usePost } from '@features/post-detail';
import { Toaster } from '@frontend-kit/ui';
import postData from '@shared/api/mocks/data/post.json';
import { server } from '@shared/api/mocks/testServer';
import { getQueryClient } from '@shared/api/tanstack-query/client';
import { spyOnToast } from '@shared/lib/testing/toast';
import { getHandlerURI } from '@shared/lib/url';
import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { http, HttpResponse } from 'msw/http';
import { cookies } from 'next/headers';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import React from 'react';

jest.mock('next/headers', () => ({
  cookies: jest.fn(),
}));
jest.mock('next-auth/react');
jest.mock('next/navigation');

const queryClient = getQueryClient();

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

describe('게시글 상세 페이지 테스트', () => {
  const mockBack = jest.fn();
  const mockPush = jest.fn();
  let view: ReturnType<typeof render>;

  beforeEach(async () => {
    queryClient.clear();
    (useSession as jest.Mock).mockReturnValue({
      data: { user: { id: '1' } },
      status: 'authenticated',
    });
    mockBack.mockClear();
    mockPush.mockClear();
    (cookies as jest.Mock).mockResolvedValue({
      has: jest.fn().mockReturnValue(true),
      get: jest.fn().mockReturnValue({ value: 'test-token' }),
    });
    (useRouter as jest.Mock).mockReturnValue({
      push: mockPush,
      back: mockBack,
    });
    (useParams as jest.Mock).mockReturnValue({
      id: '1',
    });

    // given - 게시글 상세 페이지가 그려짐
    view = render(<PostDetail />, { wrapper });
    render(<Toaster />);
    // 첫 응답 전에는 invalidateQueries가 새 MSW 핸들러로 요청하지 않고 진행 중인 조회를 재사용한다.
    await screen.findByRole('heading', { name: postData.getById.data.title });
  });

  test('게시글 수정 권한이 없으면 수정 링크를 표시하지 않는다', async () => {
    expect(
      await screen.findByRole('heading', { name: postData.getById.data.title })
    ).toBeVisible();
    expect(screen.queryByRole('link', { name: '수정' })).toBeNull();
  });

  test('편집 권한이 있는 계정의 링크와 본문은 로그아웃하면 사라진다', async () => {
    server.use(
      http.get(getHandlerURI('/api/posts/:id'), () =>
        HttpResponse.json({
          ...postData.getById,
          data: {
            ...postData.getById.data,
            title: '내 비공개 글',
            is_editable: true,
          },
        })
      )
    );
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ['post', { id: 1 }] });
    });
    expect(await screen.findByRole('link', { name: '수정' })).toHaveAttribute(
      'href',
      '/post/1/update'
    );
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    expect(screen.getByRole('alertdialog')).toBeVisible();

    (useSession as jest.Mock).mockReturnValue({
      data: null,
      status: 'unauthenticated',
    });
    server.use(
      http.get(
        getHandlerURI('/api/posts/:id'),
        () => new HttpResponse(null, { status: 403 })
      )
    );
    view.rerender(<PostDetail />);

    expect(screen.queryByText('내 비공개 글')).toBeNull();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.queryByRole('link', { name: '수정' })).toBeNull();
    expect(await screen.findByRole('alert')).toHaveTextContent('글이 없거나');
  });

  test('오프라인에서 처음 여는 글은 재연결을 기다렸다 조회한다', async () => {
    onlineManager.setOnline(false);
    try {
      (useParams as jest.Mock).mockReturnValue({ id: '2' });
      view.rerender(<PostDetail />);
      expect(screen.getByRole('status')).toHaveTextContent(
        '네트워크에 연결되면'
      );
      expect(screen.queryByRole('article')).toBeNull();
    } finally {
      act(() => onlineManager.setOnline(true));
    }
    expect(
      await screen.findByRole('heading', { name: postData.getById.data.title })
    ).toBeVisible();
  });

  test('상세 본문에서 이벤트 속성과 스타일을 제거하고 글의 서식과 링크는 유지한다', async () => {
    const contents =
      '<p style="display:none"><strong>강조</strong> <a href="/post" onclick="return false">목록</a></p>' +
      '<style>body { display:none }</style><pre><code>예제</code></pre>';
    server.use(
      http.get(getHandlerURI('/api/posts/:id'), () =>
        HttpResponse.json({ data: { title: '본문 확인', contents } })
      )
    );
    await queryClient.invalidateQueries({ queryKey: ['post', { id: 1 }] });

    const article = await screen.findByRole('article', { name: '본문 확인' });
    expect(article.querySelector('style, [style], [onclick]')).toBeNull();
    expect(article.querySelector('strong')).toHaveTextContent('강조');
    expect(article.querySelector('pre code')).toHaveTextContent('예제');
    expect(within(article).getByRole('link', { name: '목록' })).toHaveAttribute(
      'href',
      '/post'
    );
  });

  test('본문에서 hidden 속성을 제거하고 문단의 글자를 표시한다', async () => {
    server.use(
      http.get(getHandlerURI('/api/posts/:id'), () =>
        HttpResponse.json({
          data: { title: '본문 확인', contents: '<p hidden>문단 내용</p>' },
        })
      )
    );
    await queryClient.invalidateQueries({ queryKey: ['post', { id: 1 }] });

    expect(await screen.findByText('문단 내용')).toBeVisible();
  });

  test('정제 후 표시할 내용이 없으면 빈 본문을 안내한다', async () => {
    server.use(
      http.get(getHandlerURI('/api/posts/:id'), () =>
        HttpResponse.json({
          data: {
            title: '이전 글',
            contents: '<p><iframe src="/"></iframe></p>',
          },
        })
      )
    );
    await queryClient.invalidateQueries({ queryKey: ['post', { id: 1 }] });
    const article = await screen.findByRole('article', { name: '이전 글' });
    expect(article).toHaveTextContent('표시할 수 있는 본문이 없습니다.');
    expect(article.querySelector('iframe')).toBeNull();
  });

  test('작성자와 분류가 비어 있는 글은 대체 표시로 보여 준다', async () => {
    server.use(
      http.get(getHandlerURI('/api/posts/:id'), () =>
        HttpResponse.json({
          data: {
            title: postData.getById.data.title,
            contents: postData.getById.data.contents,
            created_at: null,
            user_name: null,
          },
        })
      )
    );
    await queryClient.invalidateQueries({ queryKey: ['post', { id: 1 }] });

    expect(await screen.findByText('작성자 미상')).toBeVisible();
    expect(screen.getByText('미분류')).toBeVisible();
  });

  describe('게시글 삭제', () => {
    const deleteRequest = jest.fn();
    const expectVisibleToast = (message: string) =>
      waitFor(() => expect(screen.getByText(message)).toBeVisible());
    const openConfirm = async () => {
      fireEvent.click(await screen.findByRole('button', { name: '삭제' }));
      return screen.getByRole('alertdialog', {
        name: '이 게시글을 삭제할까요?',
      });
    };

    beforeEach(async () => {
      deleteRequest.mockClear();
      server.use(
        http.get(getHandlerURI('/api/posts/:id'), () =>
          HttpResponse.json({
            ...postData.getById,
            data: { ...postData.getById.data, is_editable: true },
          })
        ),
        http.delete(getHandlerURI('/api/posts/:id'), ({ params }) => {
          deleteRequest(params.id);
          return HttpResponse.json(postData.delete);
        })
      );
      await queryClient.invalidateQueries({ queryKey: ['post', { id: 1 }] });
    });

    test('삭제 확인을 취소하면 삭제를 요청하지 않는다', async () => {
      const confirm = await openConfirm();
      const cancel = within(confirm).getByRole('button', { name: '취소' });
      expect(cancel).toHaveFocus();

      fireEvent.click(cancel);

      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
      expect(deleteRequest).not.toHaveBeenCalled();
      expect(queryClient.isMutating()).toBe(0);
    });

    test('오프라인에서 같은 글을 다시 열면 본문과 수정·삭제 동작을 숨기고 재연결 후 조회한다', async () => {
      await screen.findByRole('button', { name: '삭제' });
      view.unmount();
      server.use(
        http.get(
          getHandlerURI('/api/posts/:id'),
          () => new HttpResponse(null, { status: 404 })
        )
      );

      onlineManager.setOnline(false);
      try {
        render(<PostDetail />, { wrapper });
        expect(screen.queryByRole('article')).toBeNull();
        expect(screen.queryByRole('link', { name: '수정' })).toBeNull();
        expect(screen.queryByRole('button', { name: '삭제' })).toBeNull();
        expect(screen.getByRole('status')).toHaveTextContent(
          '네트워크에 연결되면'
        );
      } finally {
        act(() => onlineManager.setOnline(true));
      }
      expect(await screen.findByRole('alert')).toHaveTextContent('글이 없거나');
    });

    test('삭제 확인 중 재조회가 연결 대기로 바뀌면 기존 확인을 폐기한다', async () => {
      await openConfirm();
      onlineManager.setOnline(false);
      try {
        await act(async () => {
          await queryClient.invalidateQueries({
            queryKey: ['post', { id: 1 }],
          });
        });
        await waitFor(() =>
          expect(screen.queryByRole('alertdialog')).toBeNull()
        );
      } finally {
        act(() => onlineManager.setOnline(true));
      }
      expect(await screen.findByRole('button', { name: '삭제' })).toBeEnabled();
      expect(screen.queryByRole('alertdialog')).toBeNull();
      expect(deleteRequest).not.toHaveBeenCalled();
    });

    test('삭제 확인 중 재조회에서 편집 권한이 사라지면 기존 확인을 폐기한다', async () => {
      await openConfirm();
      server.use(
        http.get(
          getHandlerURI('/api/posts/:id'),
          () =>
            HttpResponse.json({
              ...postData.getById,
              data: { ...postData.getById.data, is_editable: false },
            }),
          { once: true }
        )
      );
      await act(async () => {
        await queryClient.invalidateQueries({ queryKey: ['post', { id: 1 }] });
      });
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());

      await act(async () => {
        await queryClient.invalidateQueries({ queryKey: ['post', { id: 1 }] });
      });
      expect(await screen.findByRole('button', { name: '삭제' })).toBeEnabled();
      expect(screen.queryByRole('alertdialog')).toBeNull();
      expect(deleteRequest).not.toHaveBeenCalled();
    });

    test('오프라인에서 삭제를 확인한 뒤 다른 글을 열면 재연결 시 알림만 표시한다', async () => {
      const confirm = await openConfirm();
      onlineManager.setOnline(false);
      try {
        fireEvent.click(within(confirm).getByRole('button', { name: '삭제' }));
        await waitFor(() => expect(queryClient.isMutating()).toBe(1));
        expect(
          await screen.findByText('연결되면 게시글 삭제를 요청합니다.')
        ).toHaveAttribute('role', 'status');
        expect(deleteRequest).not.toHaveBeenCalled();
        (useParams as jest.Mock).mockReturnValue({ id: '2' });
        view.rerender(<PostDetail />);
        expect(
          screen.queryByText('연결되면 게시글 삭제를 요청합니다.')
        ).toBeNull();
      } finally {
        act(() => onlineManager.setOnline(true));
      }

      await expectVisibleToast('게시글을 삭제했습니다.');
      expect(deleteRequest).toHaveBeenCalledWith('1');
      expect(mockPush).not.toHaveBeenCalled();
    });

    test('오프라인에서 확인한 삭제가 재연결 후 끝나면 삭제한 글을 다시 조회하지 않는다', async () => {
      const confirm = await openConfirm();
      const reload = jest.fn(() => new HttpResponse(null, { status: 404 }));
      server.use(http.get(getHandlerURI('/api/posts/1'), () => reload()));
      onlineManager.setOnline(false);
      try {
        fireEvent.click(within(confirm).getByRole('button', { name: '삭제' }));
        await waitFor(() => expect(queryClient.isMutating()).toBe(1));
      } finally {
        act(() => onlineManager.setOnline(true));
      }

      await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/'));
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(reload).not.toHaveBeenCalled();
      expect(screen.queryByRole('alert')).toBeNull();
    });

    test.each([true, false])(
      '삭제 중 같은 글을 다시 열면 완료 뒤 본문이 남지 않는다 (상세 응답 완료 %s)',
      async resolved => {
        const deletion = Promise.withResolvers<Response>();
        const detail = Promise.withResolvers<Response>();
        const remove = jest.fn(() => deletion.promise);
        const reload = jest.fn(() => detail.promise);
        const confirm = await openConfirm();
        server.use(
          http.delete(getHandlerURI('/api/posts/1'), () => remove()),
          http.get(getHandlerURI('/api/posts/1'), () => reload())
        );
        fireEvent.click(within(confirm).getByRole('button', { name: '삭제' }));
        await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
        view.unmount();
        view = render(<PostDetail />, { wrapper });
        await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));

        const response = HttpResponse.json({
          ...postData.getById,
          data: { ...postData.getById.data, is_editable: true },
        });
        if (resolved) {
          detail.resolve(response);
          await waitFor(() => expect(queryClient.isFetching()).toBe(0));
          expect(screen.queryByRole('article')).toBeNull();
          expect(screen.queryByRole('link', { name: '수정' })).toBeNull();
          expect(screen.queryByRole('button', { name: '삭제' })).toBeNull();
        }
        deletion.resolve(HttpResponse.json(postData.delete));
        await expectVisibleToast('게시글을 삭제했습니다.');
        if (!resolved) detail.resolve(response);
        await waitFor(() => expect(queryClient.isFetching()).toBe(0));
        expect(await screen.findByRole('alert')).toHaveTextContent(
          '글이 없거나'
        );
        expect(screen.queryByRole('article')).toBeNull();
        expect(screen.queryByRole('link', { name: '수정' })).toBeNull();
        expect(screen.queryByRole('button', { name: '삭제' })).toBeNull();
        expect(
          queryClient.getQueryData(['post', { id: 1, userId: '1' }])
        ).toBeNull();
        expect(reload).toHaveBeenCalledTimes(1);
        expect(mockPush).not.toHaveBeenCalled();
      }
    );

    test('연결 대기 중 같은 글을 다시 열면 조회와 삭제를 구분하고 실패 후 안내를 닫는다', async () => {
      const deletion = Promise.withResolvers<Response>();
      const remove = jest.fn(() => deletion.promise);
      server.use(http.delete(getHandlerURI('/api/posts/1'), () => remove()));
      const confirm = await openConfirm();
      onlineManager.setOnline(false);
      try {
        fireEvent.click(within(confirm).getByRole('button', { name: '삭제' }));
        await waitFor(() => expect(queryClient.isMutating()).toBe(1));
        view.unmount();
        view = render(<PostDetail />, { wrapper });
        expect(await screen.findByRole('status')).toHaveTextContent(
          '연결되면 게시글 삭제를 요청합니다.'
        );
        expect(screen.queryByRole('article')).toBeNull();
        expect(remove).not.toHaveBeenCalled();
        act(() => onlineManager.setOnline(true));
        expect(
          await screen.findByText('게시글을 삭제하는 중입니다.')
        ).toBeVisible();
        await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
      } finally {
        act(() => onlineManager.setOnline(true));
        deletion.resolve(new HttpResponse(null, { status: 500 }));
      }
      expect(await screen.findByRole('article')).toBeVisible();
      expect(screen.queryByText('게시글을 삭제하는 중입니다.')).toBeNull();
      expect(screen.getByRole('link', { name: '수정' })).toBeVisible();
      expect(remove).toHaveBeenCalledTimes(1);
      expect(mockPush).not.toHaveBeenCalled();
    });

    test('재진입 중 삭제가 실패하면 본문과 편집 동작이 돌아온다', async () => {
      const deletion = Promise.withResolvers<Response>();
      const remove = jest.fn(() => deletion.promise);
      const confirm = await openConfirm();
      server.use(http.delete(getHandlerURI('/api/posts/1'), () => remove()));
      fireEvent.click(within(confirm).getByRole('button', { name: '삭제' }));
      await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
      view.unmount();
      view = render(<PostDetail />, { wrapper });
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(screen.queryByRole('article')).toBeNull();
      expect(screen.queryByRole('link', { name: '수정' })).toBeNull();
      expect(screen.queryByRole('button', { name: '삭제' })).toBeNull();
      expect(screen.getByText('게시글을 삭제하는 중입니다.')).toBeVisible();
      deletion.resolve(new HttpResponse(null, { status: 500 }));
      expect(await screen.findByRole('article')).toBeVisible();
      expect(screen.queryByText('게시글을 삭제하는 중입니다.')).toBeNull();
      expect(screen.getByRole('link', { name: '수정' })).toBeVisible();
      expect(screen.getByRole('button', { name: '삭제' })).toBeEnabled();
      expect(mockPush).not.toHaveBeenCalled();
    });

    test('삭제를 기다리는 동안 실패한 상세 조회는 재연결 시 다시 시도한다', async () => {
      const deletion = Promise.withResolvers<Response>();
      const remove = jest.fn(() => deletion.promise);
      const reload = jest
        .fn(() =>
          HttpResponse.json({
            ...postData.getById,
            data: { ...postData.getById.data, is_editable: true },
          })
        )
        .mockImplementationOnce(() => new HttpResponse(null, { status: 500 }));
      const confirm = await openConfirm();
      server.use(
        http.delete(getHandlerURI('/api/posts/1'), () => remove()),
        http.get(getHandlerURI('/api/posts/1'), () => reload())
      );
      fireEvent.click(within(confirm).getByRole('button', { name: '삭제' }));
      await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
      view.unmount();
      view = render(<PostDetail />, { wrapper });
      await waitFor(() =>
        expect(
          queryClient.getQueryState(['post', { id: 1, userId: '1' }])?.status
        ).toBe('error')
      );
      act(() => onlineManager.setOnline(false));
      await act(async () => onlineManager.setOnline(true));
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(screen.queryByRole('article')).toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
      deletion.resolve(new HttpResponse(null, { status: 500 }));
      await waitFor(() => expect(queryClient.isMutating()).toBe(0));
      expect(reload).toHaveBeenCalledTimes(2);
      expect(await screen.findByRole('article')).toBeVisible();
      expect(screen.getByRole('button', { name: '삭제' })).toBeEnabled();
    });

    test('삭제 후 새 방문에서 조회가 실패해도 재연결하면 다시 조회한다', async () => {
      view.unmount();
      queryClient.setQueryData(['post', { id: 1, userId: '1' }], null);
      const reload = jest
        .fn(() => HttpResponse.json(postData.getById))
        .mockImplementationOnce(() => new HttpResponse(null, { status: 500 }));
      server.use(http.get(getHandlerURI('/api/posts/1'), () => reload()));
      view = render(<PostDetail />, { wrapper });
      await screen.findByRole('alert');
      expect(reload).toHaveBeenCalledTimes(1);
      act(() => onlineManager.setOnline(false));
      await act(async () => onlineManager.setOnline(true));
      expect(await screen.findByRole('article')).toBeVisible();
      expect(reload).toHaveBeenCalledTimes(2);
    });

    test('세션 확인 중에는 직전 삭제가 끝나도 오류를 먼저 표시하지 않는다', async () => {
      const deletion = Promise.withResolvers<Response>();
      const remove = jest.fn(() => deletion.promise);
      const confirm = await openConfirm();
      server.use(http.delete(getHandlerURI('/api/posts/1'), () => remove()));
      fireEvent.click(within(confirm).getByRole('button', { name: '삭제' }));
      await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
      view.unmount();
      (useSession as jest.Mock).mockReturnValue({ status: 'loading' });
      view = render(<PostDetail />, { wrapper });
      deletion.resolve(HttpResponse.json(postData.delete));
      await expectVisibleToast('게시글을 삭제했습니다.');
      await waitFor(() => expect(queryClient.isMutating()).toBe(0));
      expect(screen.queryByRole('alert')).toBeNull();
      expect(
        screen.getByText('게시글을 불러오는 중입니다.')
      ).toBeInTheDocument();
      expect(mockPush).not.toHaveBeenCalled();

      const reload = jest.fn(() =>
        HttpResponse.json({
          ...postData.getById,
          data: { ...postData.getById.data, is_editable: true },
        })
      );
      server.use(http.get(getHandlerURI('/api/posts/1'), () => reload()));
      (useSession as jest.Mock).mockReturnValue({
        status: 'authenticated',
        data: { user: { id: '1' } },
      });
      view.rerender(<PostDetail />);
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(reload).not.toHaveBeenCalled();
      expect(await screen.findByRole('alert')).toHaveTextContent('글이 없거나');
      expect(screen.queryByRole('article')).toBeNull();
      expect(screen.queryByRole('link', { name: '수정' })).toBeNull();
      expect(screen.queryByRole('button', { name: '삭제' })).toBeNull();

      // 다음 방문에서는 다시 서버가 반환하는 글을 표시한다.
      view.unmount();
      view = render(<PostDetail />, { wrapper });
      expect(await screen.findByRole('article')).toBeVisible();
      expect(reload).toHaveBeenCalledTimes(1);
    });

    test('삭제 중 게시판으로 돌아오면 완료 후 목록에서 삭제한 글이 사라진다', async () => {
      const response = Promise.withResolvers<Response>();
      const remove = jest.fn(() => response.promise);
      server.use(http.delete(getHandlerURI('/api/posts/1'), () => remove()));
      const confirm = await openConfirm();
      fireEvent.click(within(confirm).getByRole('button', { name: '삭제' }));
      await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));

      (useSearchParams as jest.Mock).mockReturnValue(new URLSearchParams());
      view.rerender(<PostList />);
      await screen.findByRole('link', { name: postData.getAll.data[0].title });
      server.use(
        http.get(getHandlerURI('/api/posts'), () =>
          HttpResponse.json({
            data: [],
            meta: { current_page: 1, last_page: 0, total: 0 },
          })
        )
      );
      response.resolve(HttpResponse.json(postData.delete));

      await expectVisibleToast('게시글을 삭제했습니다.');
      expect(
        await screen.findByText('표시할 게시글이 없습니다.')
      ).toBeVisible();
      expect(
        queryClient.getQueryState(['post', { id: 1, userId: '1' }])
          ?.isInvalidated
      ).toBe(true);
      expect(mockPush).not.toHaveBeenCalled();
    });

    test('연속으로 삭제를 확인해도 한 번만 요청하고 홈 이동 전까지 다시 삭제할 수 없다', async () => {
      const response = Promise.withResolvers<Response>();
      server.use(
        http.delete(getHandlerURI('/api/posts/:id'), ({ params }) => {
          deleteRequest(params.id);
          return response.promise;
        })
      );
      const trigger = await screen.findByRole('button', { name: '삭제' });
      trigger.focus();
      const confirm = await openConfirm();
      const submit = within(confirm).getByRole('button', { name: '삭제' });

      act(() => {
        fireEvent.click(submit);
        fireEvent.click(submit);
      });

      await waitFor(() => expect(deleteRequest).toHaveBeenCalledWith('1'));
      expect(trigger).toHaveAttribute('aria-disabled', 'true');
      expect(screen.queryByRole('link', { name: '수정' })).toBeNull();
      expect(trigger).toHaveFocus();
      expect(screen.getByText('게시글을 삭제하는 중입니다.')).toBeVisible();
      fireEvent.click(trigger);
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
      expect(mockPush).not.toHaveBeenCalled();
      const reload = jest.fn(() => new HttpResponse(null, { status: 404 }));
      server.use(http.get(getHandlerURI('/api/posts/1'), () => reload()));
      response.resolve(HttpResponse.json(postData.delete));

      expect(
        await screen.findByText('게시글을 삭제했습니다.')
      ).toBeInTheDocument();
      expect(trigger).toHaveAttribute('aria-disabled', 'true');
      fireEvent.click(trigger);
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
      expect(deleteRequest).toHaveBeenCalledTimes(1);
      expect(reload).not.toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith('/');
      expect(mockPush).toHaveBeenCalledTimes(1);
    });

    test('다른 탭에서 계정을 바꾼 뒤 확인한 삭제는 API에 보내지 않는다', async () => {
      const confirm = await openConfirm();
      server.use(
        http.get(getHandlerURI('/api/users'), () =>
          HttpResponse.json({ data: { id: 2 } })
        )
      );
      fireEvent.click(within(confirm).getByRole('button', { name: '삭제' }));
      await expectVisibleToast('게시글을 삭제하지 못했습니다.');
      expect(deleteRequest).not.toHaveBeenCalled();
      expect(mockPush).not.toHaveBeenCalled();
    });

    test('삭제에 실패하면 같은 화면에서 다시 확인하고 삭제할 수 있다', async () => {
      server.use(
        http.delete(
          getHandlerURI('/api/posts/:id'),
          () => new HttpResponse(null, { status: 500 }),
          { once: true }
        )
      );
      const trigger = await screen.findByRole('button', { name: '삭제' });
      trigger.focus();
      const confirm = await openConfirm();

      fireEvent.click(within(confirm).getByRole('button', { name: '삭제' }));

      expect(
        await screen.findByText('게시글을 삭제하지 못했습니다.')
      ).toBeInTheDocument();
      expect(mockPush).not.toHaveBeenCalled();
      expect(trigger).toHaveFocus();
      expect(trigger).toHaveAttribute('aria-disabled', 'false');
      expect(screen.getByRole('link', { name: '수정' })).toHaveAttribute(
        'href',
        '/post/1/update'
      );

      const retry = await openConfirm();
      fireEvent.click(within(retry).getByRole('button', { name: '삭제' }));

      await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/'));
      expect(deleteRequest).toHaveBeenCalledTimes(1);
    });
  });

  test('게시글 상세 API 호출에 성공한다', async () => {
    // when - 게시글 상세 API 호출한다
    const { result } = renderHook(() => usePost(), { wrapper });

    // then - 호출에 성공한다
    await waitFor(() => {
      expect(result.current.isSuccess).toBeTruthy();
      expect(result.current.data?.data).toMatchObject(postData.getById.data);
    });
  });

  test.each([
    ['분류가 없는 글', '미분류', null],
    ['FAQ 글', 'FAQ', 'faq'],
    ['알 수 없는 분류의 글', '미분류', 'constructor'],
  ])('%s은 분류를 %s로 표시한다', async (_, label, type) => {
    server.use(
      http.get(getHandlerURI('/api/posts/:id'), () =>
        HttpResponse.json({
          ...postData.getById,
          data: { ...postData.getById.data, type },
        })
      )
    );
    await queryClient.invalidateQueries({ queryKey: ['post', { id: 1 }] });

    expect(await screen.findByText(label)).toBeVisible();
  });

  test('조회 실패 시 오류 화면을 유지하고 사용자가 복귀를 선택한다', async () => {
    const toastCalls = spyOnToast();
    server.use(
      http.get(getHandlerURI('/api/posts/:id'), () => {
        return new HttpResponse(null, {
          status: 500,
        });
      })
    );
    await queryClient.invalidateQueries({ queryKey: ['post', { id: 1 }] });

    // when - 게시글 상세 API 호출한다
    const { result } = renderHook(() => usePost(), { wrapper });

    // then - 호출에 실패한다
    await waitFor(() => {
      expect(result.current.isError).toBeTruthy();
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '글이 없거나 일시적인 오류가 발생했습니다.'
    );
    expect(
      screen.getByRole('link', { name: '게시판으로 돌아가기' })
    ).toHaveAttribute('href', '/post');
    expect(toastCalls.success).not.toHaveBeenCalled();
    expect(toastCalls.error).not.toHaveBeenCalled();
    expect(mockBack).not.toHaveBeenCalled();
  });
});
