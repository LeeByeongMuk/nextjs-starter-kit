import PostList from '@app/(domain)/post/(list)/page';
import CreatePost from '@app/(domain)/post/create/page';
import { useCreatePost } from '@features/post-create';
import postData from '@shared/api/mocks/data/post.json';
import { server } from '@shared/api/mocks/testServer';
import { getQueryClient } from '@shared/api/tanstack-query/client';
import { getHandlerURI } from '@shared/lib/url';
import Toaster from '@shared/ui/toast/Toaster';
import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { http, HttpResponse } from 'msw/http';
import { cookies } from 'next/headers';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import React from 'react';

jest.mock('next/headers', () => ({
  cookies: jest.fn(),
}));
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
  usePathname: () => '/post/create',
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock('next-auth/react');
jest.mock('next/dynamic', () => () => {
  function MockEditor({
    onChange,
    isInvalid,
  }: {
    onChange: (value: string) => void;
    isInvalid: boolean;
  }) {
    return (
      <textarea
        aria-label="본문"
        aria-invalid={isInvalid}
        aria-describedby={isInvalid ? 'contents-error' : undefined}
        onChange={event => onChange(event.target.value)}
      />
    );
  }
  return MockEditor;
});

const queryClient = getQueryClient();

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

describe('게시글 생성 테스트', () => {
  const useSessionMock = useSession as jest.Mock;
  const mockPush = jest.fn();
  let view: ReturnType<typeof render>;

  beforeEach(() => {
    mockPush.mockClear();
    (cookies as jest.Mock).mockResolvedValue({
      has: jest.fn().mockReturnValue(true),
      get: jest.fn().mockReturnValue({ value: 'test-token' }),
    });

    (useRouter as jest.Mock).mockReturnValue({
      push: mockPush,
    });

    useSessionMock.mockReturnValue({
      status: 'authenticated',
      data: { user: { id: '1' } },
      update: jest.fn(),
    });

    // given - 게시글 생성 페이지가 그려진다
    view = render(<CreatePost />, { wrapper });
    render(<Toaster />);
  });

  afterEach(() => {
    queryClient.clear();
  });

  describe('제목 형식을 확인한다', () => {
    test('제목이 입력되지 않으면 에러 메시지를 출력한다', async () => {
      // when - 제목을 입력하지 않고 제출 버튼을 클릭한다
      fireEvent.submit(screen.getByRole('button', { name: '저장' }));

      // then - 에러 메시지가 출력된다
      await waitFor(() =>
        expect(screen.getByLabelText('제목')).toHaveAccessibleDescription(
          '제목을 입력해 주세요.'
        )
      );
    });
    test('제목을 입력하면 에러 메시지를 출력하지 않는다', () => {
      // when - 제목을 입력하고 제출 버튼을 클릭한다
      fireEvent.input(screen.getByLabelText('제목'), {
        target: {
          value: '제목',
        },
      });
      fireEvent.submit(screen.getByRole('button', { name: '저장' }));

      // then - 에러 메시지가 출력되지 않는다
      expect(screen.getByLabelText('제목')).toHaveAttribute(
        'aria-invalid',
        'false'
      );
    });
  });

  describe('분류 선택지를 확인한다', () => {
    test('분류 선택, 자유, 공지, FAQ 순서로 표시한다', () => {
      const select = screen.getByRole<HTMLSelectElement>('combobox', {
        name: '분류',
      });

      expect(
        Array.from(select.options, option => [option.text, option.value])
      ).toEqual([
        ['분류 선택', ''],
        ['자유', 'free'],
        ['공지', 'notice'],
        ['FAQ', 'faq'],
      ]);
    });
  });

  describe('내용 형식을 확인한다', () => {
    test('내용이 입력되지 않으면 에러 메시지를 출력한다', async () => {
      // when - 내용을 입력하지 않고 제출 버튼을 클릭한다
      fireEvent.submit(screen.getByRole('button', { name: '저장' }));

      // then - 에러 메시지가 출력된다
      await waitFor(() =>
        expect(screen.getByLabelText('본문')).toHaveAccessibleDescription(
          '본문을 입력해 주세요.'
        )
      );
    });
    test('내용을 입력하면 에러 메시지를 출력하지 않는다', () => {
      // when - 내용을 입력하고 제출 버튼을 클릭한다
      fireEvent.change(screen.getByRole('textbox', { name: '본문' }), {
        target: {
          value: '내용',
        },
      });
      fireEvent.submit(screen.getByRole('button', { name: '저장' }));
      // then - 에러 메시지가 출력되지 않는다
      expect(screen.getByLabelText('본문')).toHaveAttribute(
        'aria-invalid',
        'false'
      );
    });
  });

  describe('게시글 공개 여부 라디오박스 형식을 확인한다', () => {
    test('태그가 입력되지 않으면 에러 메시지를 출력한다', async () => {
      // when - 제출 버튼을 클릭한다
      fireEvent.submit(screen.getByRole('button', { name: '저장' }));

      // then - 에러 메시지가 출력된다
      await waitFor(() =>
        expect(
          screen.getByRole('group', { name: '공개 범위' })
        ).toHaveAccessibleDescription('공개 범위를 선택해 주세요.')
      );
    });
    test('태그를 입력하면 에러 메시지를 출력하지 않는다', () => {
      // when - 라디오박스를 선택하고 제출 버튼을 클릭한다
      fireEvent.click(screen.getByLabelText('공개'));
      fireEvent.submit(screen.getByRole('button', { name: '저장' }));

      // then - 에러 메시지가 출력되지 않는다
      expect(screen.getByRole('group', { name: '공개 범위' })).toHaveAttribute(
        'aria-invalid',
        'false'
      );
    });
  });

  describe('게시글 생성 API 호출', () => {
    const fillDraft = () => {
      fireEvent.input(screen.getByLabelText('제목'), {
        target: { value: '제목' },
      });
      fireEvent.change(screen.getByLabelText('본문'), {
        target: { value: '내 초안' },
      });
      fireEvent.change(screen.getByLabelText('분류'), {
        target: { value: 'free' },
      });
      fireEvent.click(screen.getByLabelText('공개'));
    };

    test('등록 중 게시판으로 돌아오면 새 글이 나타나고 해당 글의 상세 캐시를 무효화한다', async () => {
      const response = Promise.withResolvers<Response>();
      const save = jest.fn(() => response.promise);
      server.use(http.post(getHandlerURI('/api/posts'), () => save()));
      const detailKey = ['post', { id: 6, userId: null }];
      queryClient.setQueryData(detailKey, null);
      fillDraft();
      fireEvent.submit(screen.getByRole('button', { name: '저장' }));
      await waitFor(() => expect(save).toHaveBeenCalledTimes(1));

      view.rerender(<PostList />);
      await screen.findByRole('link', { name: postData.getAll.data[0].title });
      server.use(
        http.get(getHandlerURI('/api/posts'), () =>
          HttpResponse.json({
            data: [{ id: 6, title: '제목' }],
            meta: { current_page: 1, last_page: 1, total: 1 },
          })
        )
      );
      response.resolve(HttpResponse.json({ data: { id: 6 } }));

      expect(await screen.findByText('게시글을 등록했습니다.')).toBeVisible();
      expect(await screen.findByRole('link', { name: '제목' })).toHaveAttribute(
        'href',
        '/post/6'
      );
      expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(true);
      expect(mockPush).not.toHaveBeenCalled();
    });

    test('오프라인에서 등록한 뒤 새 글을 쓰면 재연결 시 알림만 표시한다', async () => {
      fillDraft();
      onlineManager.setOnline(false);
      try {
        fireEvent.submit(screen.getByRole('button', { name: '저장' }));
        await waitFor(() => expect(queryClient.isMutating()).toBe(1));
        view.rerender(<CreatePost key="new" />);
        fireEvent.input(screen.getByLabelText('제목'), {
          target: { value: '새 초안' },
        });
      } finally {
        act(() => onlineManager.setOnline(true));
      }

      expect(await screen.findByText('게시글을 등록했습니다.')).toBeVisible();
      expect(mockPush).not.toHaveBeenCalled();
      expect(screen.getByLabelText('제목')).toHaveValue('새 초안');
    });

    test('오프라인 제출 후 현재 계정이 바뀌면 재연결해도 초안을 등록하지 않는다', async () => {
      const save = jest.fn();
      server.use(
        http.post(getHandlerURI('/api/posts'), () => {
          save();
          return HttpResponse.json({ data: { id: 1 } });
        })
      );
      fillDraft();

      onlineManager.setOnline(false);
      try {
        fireEvent.submit(screen.getByRole('button', { name: '저장' }));
        await waitFor(() => expect(queryClient.isMutating()).toBe(1));
        server.use(
          http.get(getHandlerURI('/api/users'), () =>
            HttpResponse.json({ data: { id: 2 } })
          )
        );
      } finally {
        act(() => onlineManager.setOnline(true));
      }

      expect(
        await screen.findByText('게시글을 등록하지 못했습니다.')
      ).toBeVisible();
      expect(save).not.toHaveBeenCalled();
      expect(mockPush).not.toHaveBeenCalled();
      expect(screen.getByLabelText('본문')).toHaveValue('내 초안');
    });

    test('저장 중 연속 제출을 무시하고 요청이 실패하면 다시 저장할 수 있다', async () => {
      const firstResponse = Promise.withResolvers<Response>();
      const save = jest
        .fn()
        .mockReturnValueOnce(firstResponse.promise)
        .mockReturnValue(HttpResponse.json({ data: { id: 1 } }));
      server.use(http.post(getHandlerURI('/api/posts'), () => save()));

      fireEvent.input(screen.getByLabelText('제목'), {
        target: { value: '제목' },
      });
      fireEvent.change(screen.getByLabelText('본문'), {
        target: { value: '<p>본문</p>' },
      });
      fireEvent.change(screen.getByLabelText('분류'), {
        target: { value: 'free' },
      });
      fireEvent.click(screen.getByLabelText('공개'));
      const button = screen.getByRole<HTMLButtonElement>('button', {
        name: '저장',
      });
      if (!button.form) throw new Error('게시글 폼을 찾을 수 없습니다.');
      const form = button.form;

      act(() => {
        fireEvent.submit(form);
        fireEvent.submit(form);
      });
      await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
      expect(button).toBeDisabled();
      expect(button).toHaveAccessibleName('저장 중…');
      fireEvent.submit(form);
      firstResponse.resolve(new HttpResponse(null, { status: 500 }));

      await waitFor(() => expect(button).toBeEnabled());
      expect(save).toHaveBeenCalledTimes(1);
      expect(screen.getByLabelText('본문')).toHaveValue('<p>본문</p>');

      fireEvent.submit(form);
      await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/post/1'));
    });

    test('글 전체의 UTF-8 JSON 크기가 한도를 넘으면 안내하고 줄인 후 저장할 수 있다', async () => {
      const save = jest.fn(() => HttpResponse.json({ data: { id: 1 } }));
      server.use(http.post(getHandlerURI('/api/posts'), () => save()));
      fireEvent.input(screen.getByLabelText('제목'), {
        target: { value: '제목' },
      });
      const contents = screen.getByLabelText('본문');
      fireEvent.change(contents, {
        target: { value: `<p>${'한글"'.repeat(64 * 1024)}</p>` },
      });
      fireEvent.change(screen.getByLabelText('분류'), {
        target: { value: 'free' },
      });
      fireEvent.click(screen.getByLabelText('공개'));
      const button = screen.getByRole('button', { name: '저장' });

      fireEvent.submit(button);
      expect(
        await screen.findByText(/글 전체가 384 KiB를 넘습니다/)
      ).toBeVisible();
      expect(save).not.toHaveBeenCalled();

      fireEvent.change(contents, { target: { value: '<p>수정한 내용</p>' } });
      await waitFor(() =>
        expect(contents).toHaveAttribute('aria-invalid', 'false')
      );
      fireEvent.submit(button);
      await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    });

    test('등록 화면에서 재연결하면 상세로 이동하고 이동 전까지 재제출을 막는다', async () => {
      const save = jest.fn(() => HttpResponse.json({ data: { id: 1 } }));
      server.use(http.post(getHandlerURI('/api/posts'), () => save()));
      fillDraft();
      const button = screen.getByRole<HTMLButtonElement>('button', {
        name: '저장',
      });
      if (!button.form) throw new Error('게시글 폼을 찾을 수 없습니다.');
      const form = button.form;

      onlineManager.setOnline(false);
      try {
        fireEvent.submit(form);
        await waitFor(() => expect(queryClient.isMutating()).toBe(1));
        expect(mockPush).not.toHaveBeenCalled();
      } finally {
        act(() => onlineManager.setOnline(true));
      }
      expect(
        await screen.findByRole('button', { name: '저장 완료' })
      ).toBeDisabled();
      expect(
        await screen.findByText('게시글을 등록했습니다.')
      ).toBeInTheDocument();
      expect(mockPush).toHaveBeenCalledWith('/post/1');
      expect(form).toBeInTheDocument();
      await waitFor(() => expect(form).toHaveAttribute('aria-busy', 'false'));

      await act(async () => {
        fireEvent.submit(form);
      });
      expect(save).toHaveBeenCalledTimes(1);
      expect(mockPush).toHaveBeenCalledTimes(1);
    });

    test('게시글 생성에 실패하면 에러 알럿이 출력한다', async () => {
      server.use(
        http.post(getHandlerURI('/api/posts'), () => {
          return new HttpResponse(null, { status: 500 });
        })
      );
      // given - 게시글 생성 API 가 실패한다
      const { result } = renderHook(() => useCreatePost(), { wrapper });

      act(() => {
        result.current.mutate({
          user_id: '1',
          title: '제목',
          contents: '내용',
          type: 'notice',
          is_open: true,
        });
      });

      // then - 에러 알럿이 출력된다
      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(
        await screen.findByText('게시글을 등록하지 못했습니다.')
      ).toBeInTheDocument();
    });
  });
});
