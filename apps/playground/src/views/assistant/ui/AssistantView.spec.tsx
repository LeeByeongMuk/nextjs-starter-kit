import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { StrictMode } from 'react';

import AssistantView from './AssistantView';

function button(name: string) {
  return screen.getByRole('button', { name });
}

async function advance(ms = 1_300) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask'] });
});

afterEach(() => {
  jest.useRealTimers();
});

it('로컬 작성에는 원문 번호만 보내고 승인한 수정본은 이 탭에만 둔다', async () => {
  const generated = {
    title: '검색 도움말',
    body: 'FAQ 분류에서 제목을 검색하세요.',
  };
  const request = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json(generated));
  const writes = jest.spyOn(Storage.prototype, 'setItem');
  render(<AssistantView model="gemma3:4b" />);
  expect(screen.getByText(/내 컴퓨터의 gemma3:4b/)).toBeVisible();
  fireEvent.change(screen.getByRole('combobox'), { target: { value: '1' } });
  fireEvent.click(button('초안 작성'));
  await advance();
  expect(request).toHaveBeenCalledWith(
    '/assistant/draft',
    expect.objectContaining({
      method: 'POST',
      body: '1',
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    })
  );
  expect(writes).not.toHaveBeenCalled();
  const title = screen.getByLabelText('공지 제목');
  expect(title).toHaveValue(generated.title);
  expect(screen.getByRole('article')).toHaveTextContent(generated.body);
  fireEvent.change(title, { target: { value: '내가 고친 제목' } });
  fireEvent.click(button('승인하고 초안 저장'));
  await advance();
  expect(request).toHaveBeenCalledTimes(1);
  expect(writes).toHaveBeenCalledTimes(1);
  expect(writes.mock.calls[0][1]).toContain('내가 고친 제목');
});

it('작성 중단 뒤 늦게 도착한 모델 응답은 버리고 거절한 초안은 저장하지 않는다', async () => {
  let resolve: (response: Response) => void;
  const delayed = new Promise<Response>(done => {
    resolve = done;
  });
  const generated = { title: '공지 제목 예시', body: '로그인 후 작성하세요.' };
  const request = jest
    .spyOn(globalThis, 'fetch')
    .mockReturnValueOnce(delayed)
    .mockResolvedValueOnce(Response.json(generated));
  const writes = jest.spyOn(Storage.prototype, 'setItem');
  render(<AssistantView model="qwen2.5:7b" />);
  fireEvent.click(button('초안 작성'));
  await advance();
  const signal = request.mock.calls[0][1]?.signal;
  expect(signal?.aborted).toBe(false);
  fireEvent.click(button('작성 중단'));
  expect(signal?.aborted).toBe(true);
  resolve!(Response.json(generated));
  await advance();
  expect(screen.queryByLabelText('공지 제목')).not.toBeInTheDocument();
  fireEvent.click(button('다시 시도'));
  await advance();
  fireEvent.click(button('거절'));
  await advance();
  expect(screen.getByRole('status')).toHaveTextContent('거절했습니다');
  expect(writes).not.toHaveBeenCalled();
  expect(request).toHaveBeenCalledTimes(2);
});

it('로컬 응답이 잘못되어도 모의 초안으로 대신하지 않는다', async () => {
  const request = jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
    Response.json({
      title: '잘못된 응답',
      body: '확인',
      approved: true,
    })
  );
  render(<AssistantView model="gemma3:4b" />);
  fireEvent.click(button('초안 작성'));
  await advance();
  expect(screen.getByRole('alert')).toHaveTextContent('로컬 Ollama');
  expect(screen.queryByLabelText('공지 제목')).not.toBeInTheDocument();
  fireEvent.click(button('오류 재현'));
  await advance();
  expect(screen.getByRole('alert')).toHaveTextContent('예시 오류');
  expect(request).toHaveBeenCalledTimes(1);
});

it('다른 요청이 끝나기 전에는 기다리라고 안내하고 직접 재시도할 때만 다시 보낸다', async () => {
  const request = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  render(<AssistantView model="gemma3:4b" />);
  fireEvent.click(button('초안 작성'));
  await advance(10_000);
  expect(screen.getByRole('alert')).toHaveTextContent('다른 초안');
  expect(request).toHaveBeenCalledTimes(1);
  fireEvent.click(button('다시 시도'));
  await advance();
  expect(screen.getByRole('alert')).toHaveTextContent('로컬 Ollama');
  expect(request).toHaveBeenCalledTimes(2);
  expect(screen.queryByLabelText('공지 제목')).not.toBeInTheDocument();
});

it('AG-UI 진행 단계를 표시하고 A2UI에서 확인한 편집본을 승인한 경우에만 한 번 저장한다', async () => {
  const writes = jest.spyOn(Storage.prototype, 'setItem');
  const { unmount } = render(
    <StrictMode>
      <AssistantView />
    </StrictMode>
  );
  fireEvent.change(screen.getByRole('combobox', { name: '원본 게시글' }), {
    target: { value: '1' },
  });
  fireEvent.click(button('초안 작성'));
  expect(button('작성 중단')).toHaveFocus();
  await advance(100);
  expect(screen.getByRole('status')).toHaveTextContent('게시글 확인 중');
  await advance(600);
  expect(screen.getByRole('status')).toHaveTextContent('초안 작성 중');
  await advance(600);
  expect(screen.getByRole('status')).toHaveTextContent('승인 대기 중');
  const preview = screen.getByRole('article', { name: '공지 미리보기' });
  expect(preview).toHaveTextContent('게시판 검색 방법 안내');
  fireEvent.change(screen.getByLabelText('공지 제목'), {
    target: { value: '검색 안내' },
  });
  fireEvent.change(screen.getByLabelText('공지 본문'), {
    target: { value: '분류를 선택해 주세요.' },
  });
  expect(within(preview).getByRole('heading')).toHaveTextContent('검색 안내');
  expect(preview).toHaveTextContent('분류를 선택해 주세요.');
  fireEvent.submit(screen.getByRole('form', { name: '공지 초안 편집' }));
  expect(writes).not.toHaveBeenCalled();
  const approve = button('승인하고 초안 저장');
  fireEvent.click(approve);
  fireEvent.click(approve);
  await advance(50);
  expect(writes).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('status')).toHaveTextContent('저장했습니다');
  expect(screen.getAllByText('RUN_STARTED')).toHaveLength(2);
  expect(screen.getAllByText('RUN_FINISHED')).toHaveLength(2);
  unmount();
  render(<AssistantView />);
  const saved = screen.getByRole('region', { name: '보관한 초안 1건' });
  fireEvent.click(within(saved).getByText('검색 안내'));
  expect(saved).toHaveTextContent('분류를 선택해 주세요.');
});

it('잘못된 내용은 미리보기와 승인을 막고 거절한 초안을 다음 작업에 남기지 않는다', async () => {
  render(<AssistantView />);
  fireEvent.click(button('초안 작성'));
  await advance();
  fireEvent.change(screen.getByLabelText('공지 제목'), {
    target: { value: ' ' },
  });
  fireEvent.change(screen.getByLabelText('공지 본문'), {
    target: { value: '<img src=x>' },
  });
  fireEvent.click(button('승인하고 초안 저장'));
  await advance(50);
  expect(screen.getByLabelText('공지 제목')).toHaveAccessibleDescription(
    '제목을 입력해 주세요.'
  );
  expect(screen.getByLabelText('공지 본문')).toHaveAttribute(
    'aria-invalid',
    'true'
  );
  expect(screen.queryByRole('article')).not.toBeInTheDocument();
  expect(
    screen.getByText(/올바르게 입력하면 미리보기가 표시/)
  ).toBeInTheDocument();
  fireEvent.click(button('거절'));
  await advance(50);
  expect(screen.getByRole('status')).toHaveTextContent('거절했습니다');
  expect(screen.getAllByText('RUN_FINISHED')).toHaveLength(2);
  expect(sessionStorage.length).toBe(0);
  fireEvent.click(button('초안 작성'));
  await advance();
  expect(screen.getByLabelText('공지 제목')).toHaveValue(
    '게시판 글쓰기 권한 안내'
  );
});

it('중단한 응답을 무시하고 실패한 모의 실행을 원문 그대로 재시도한다', async () => {
  render(<AssistantView />);
  fireEvent.click(button('초안 작성'));
  await advance(100);
  fireEvent.click(button('작성 중단'));
  expect(screen.getByRole('status')).toHaveTextContent('중단했습니다');
  fireEvent.click(button('오류 재현'));
  await advance();
  expect(screen.getByRole('alert')).toHaveTextContent('다시 시도');
  expect(screen.getByText('RUN_ERROR')).toBeInTheDocument();
  expect(screen.queryByRole('form')).not.toBeInTheDocument();
  fireEvent.click(button('다시 시도'));
  await advance();
  expect(screen.getByRole('article')).toHaveTextContent(
    '게시판 글쓰기 권한 안내'
  );
  expect(sessionStorage.length).toBe(0);
});

it('저장 실패 시 승인한 내용을 화면에 남기고 같은 내용으로 저장을 다시 시도한다', async () => {
  render(<AssistantView />);
  fireEvent.click(button('초안 작성'));
  await advance();
  jest.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new Error();
  });
  fireEvent.click(button('승인하고 초안 저장'));
  await advance(50);
  expect(screen.getByRole('alert')).toHaveTextContent('저장하지 못했습니다');
  expect(screen.getByRole('article')).toHaveTextContent(
    '게시판 글쓰기 권한 안내'
  );
  expect(sessionStorage.length).toBe(0);
  expect(
    screen.queryByRole('button', { name: '초안 작성' })
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: '오류 재현' })
  ).not.toBeInTheDocument();
  expect(screen.getByRole('combobox')).toBeDisabled();
  fireEvent.click(button('다시 저장'));
  expect(
    screen.getByRole('region', { name: '보관한 초안 1건' })
  ).toBeInTheDocument();
  expect(screen.getAllByText('RUN_STARTED')).toHaveLength(2);
});

it('저장할 수 없는 초안을 명시적으로 버린 뒤에만 새 작업을 연다', async () => {
  render(<AssistantView />);
  fireEvent.click(button('초안 작성'));
  await advance();
  jest.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new Error();
  });
  fireEvent.click(button('승인하고 초안 저장'));
  await advance(50);
  const discard = button('저장하지 않은 초안 버리기');
  discard.focus();
  fireEvent.click(discard);
  const dialog = await screen.findByRole('alertdialog', {
    name: '저장하지 않은 초안을 버릴까요?',
  });
  const cancel = within(dialog).getByRole('button', { name: '취소' });
  await waitFor(() => expect(cancel).toHaveFocus());
  fireEvent.click(cancel);
  await waitFor(() =>
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  );
  expect(screen.getByRole('article')).toHaveTextContent(
    '게시판 글쓰기 권한 안내'
  );
  expect(button('다시 저장')).toBeEnabled();
  fireEvent.click(discard);
  fireEvent.click(await screen.findByRole('button', { name: '버리기' }));
  await waitFor(() => expect(button('초안 작성')).toHaveFocus());
  expect(screen.queryByRole('article')).not.toBeInTheDocument();
  expect(sessionStorage.length).toBe(0);
});
