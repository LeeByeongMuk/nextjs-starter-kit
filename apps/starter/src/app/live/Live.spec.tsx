import { spyOnToast } from '@shared/lib/testing/toast';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

import Live from './page';

jest.mock('next/server', () => ({ connection: async () => {} }));

const streams: Stream[] = [];
const key = 'live.notice-preferences.v1';
const item = { id: '1', title: '검색 안내', updatedAt: '2026-04-17T00:00:00Z' };
const notice = { ...item, id: '2', title: '점검 공지' };
const original = Object.getOwnPropertyDescriptor(globalThis, 'EventSource');

class Stream {
  static CLOSED = 2;
  readyState = 1;
  close = jest.fn();
  onmessage: ((event: { data: string; lastEventId?: string }) => void) | null =
    null;
  onerror: (() => void) | null = null;

  constructor(readonly url: string) {
    streams.push(this);
  }

  send(...items: (typeof item)[]) {
    const data = JSON.stringify({ page: 1, total: items.length, items });
    act(() => this.onmessage?.({ data, lastEventId: '2' }));
  }
}

beforeAll(() => {
  Object.defineProperty(globalThis, 'EventSource', {
    value: Stream,
    configurable: true,
    writable: true,
  });
});

beforeEach(() => {
  streams.length = 0;
  jest.replaceProperty(process, 'env', { ...process.env });
  delete process.env.APP_API_URL;
  delete process.env.LIVE_NOTIFICATIONS;
  delete process.env.LIVE_PREFERENCES;
});

afterAll(() => {
  if (original) Object.defineProperty(globalThis, 'EventSource', original);
  else Reflect.deleteProperty(globalThis, 'EventSource');
});

async function open() {
  const view = render(await Live());
  await waitFor(() =>
    expect(screen.getByRole('button', { name: '설정 저장' })).toBeEnabled()
  );
  return view;
}

function choose(scope: string) {
  fireEvent.change(screen.getByRole('combobox', { name: '받을 공지' }), {
    target: { value: scope },
  });
}

function save() {
  fireEvent.click(screen.getByRole('button', { name: '설정 저장' }));
}

test('중복 이벤트는 한 번만 표시하고 수정, 게시 취소와 재연결 결과를 반영한다', async () => {
  const { unmount } = await open();
  const stream = streams[0];
  expect(stream.url).toBe('/api/live');
  expect(screen.getByRole('status')).toHaveTextContent('연결 중');
  stream.send(item);
  stream.send(item);
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  stream.send({ ...item, title: '수정한 제목' });
  expect(screen.getByText('수정한 제목')).toBeVisible();
  expect(screen.queryByText(item.title)).not.toBeInTheDocument();
  stream.send();
  expect(screen.getByText(/새 공지가 올라오면/)).toBeVisible();

  stream.send(item);
  act(() => stream.onerror?.());
  expect(screen.queryByText(item.title)).not.toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('다시 시도');
  stream.send(item);
  expect(screen.getByText(item.title)).toBeVisible();
  stream.send(item, item);
  expect(screen.queryByText(item.title)).not.toBeInTheDocument();
  act(() => stream.onmessage?.({ data: '{' }));
  expect(screen.getByRole('status')).toHaveTextContent('다시 시도');
  stream.send(item);
  expect(screen.getByText(item.title)).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: '수신 멈추기' }));
  expect(stream.close).toHaveBeenCalledTimes(1);
  stream.send(notice);
  expect(screen.queryByText(notice.title)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '다시 연결' }));
  const next = streams[1];
  expect(next.url).toBe('/api/live?after=2');
  next.readyState = Stream.CLOSED;
  act(() => next.onerror?.());
  expect(screen.getByRole('alert')).toHaveTextContent('연결이 끊겼습니다');
  fireEvent.click(screen.getByRole('button', { name: '다시 연결' }));
  streams[2].send(notice);
  expect(screen.getByText(notice.title)).toBeVisible();
  unmount();
  expect(streams[2].close).toHaveBeenCalledTimes(1);
  expect(streams[2].onmessage).toBeNull();
});

test('선택한 조건에 맞는 공지만 표시하고 저장한 조건은 탭 안에서 복원한다', async () => {
  const view = await open();
  streams[0].send(item, notice);
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  choose('keyword');
  const field = screen.getByRole('textbox', { name: '제목에 포함할 단어' });
  save();
  expect(await screen.findByRole('alert')).toHaveTextContent('1~20자');
  expect(field).toHaveAccessibleDescription(/1~20자/);
  expect(sessionStorage.getItem(key)).toBeNull();
  fireEvent.change(field, { target: { value: ' 점검 ' } });
  save();
  await waitFor(() =>
    expect(screen.queryByText(item.title)).not.toBeInTheDocument()
  );
  expect(screen.getByText(notice.title)).toBeVisible();
  view.unmount();
  await open();
  expect(screen.getByRole('textbox')).toHaveValue('점검');
  streams[1].send(item);
  expect(screen.getByText(/조건에 맞는 공지가 없습니다/)).toBeVisible();
  choose('all');
  save();
  expect(await screen.findByText(item.title)).toBeVisible();
  expect(sessionStorage.getItem(key)).not.toContain('점검');
});

test('브라우저에서 연결을 만들지 못해도 설정은 유지하고 다시 시도할 수 있다', async () => {
  const create = jest
    .spyOn(globalThis, 'EventSource')
    .mockImplementationOnce(() => {
      throw new Error();
    });
  await open();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    '연결이 끊겼습니다'
  );
  create.mockRestore();
  fireEvent.click(screen.getByRole('button', { name: '다시 연결' }));
  streams[0].send(item);
  expect(screen.getByText(item.title)).toBeVisible();
});

test('손상된 설정은 직접 저장할 때까지 유지하고 저장 실패를 알린다', async () => {
  sessionStorage.setItem(key, '{');
  const { error } = spyOnToast();
  await open();
  expect(screen.getByRole('alert')).toHaveTextContent('읽지 못했습니다');
  expect(sessionStorage.getItem(key)).toBe('{');
  jest.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new Error();
  });
  save();
  await waitFor(() => expect(error).toHaveBeenCalledTimes(1));
  expect(sessionStorage.getItem(key)).toBe('{');
  save();
  await waitFor(() =>
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  );
  expect(sessionStorage.getItem(key)).toContain('all');
});

test.each(['false', 'unexpected'])(
  '알림 플래그 %s는 연결을 시작하지 않고 설정은 사용할 수 있다',
  async value => {
    process.env.LIVE_NOTIFICATIONS = value;
    await open();
    expect(streams).toHaveLength(0);
    expect(screen.getByRole('combobox')).toBeEnabled();
  }
);

test.each(['false', 'unexpected'])(
  '설정 플래그 %s는 폼과 이전 조건을 함께 차단한다',
  async value => {
    sessionStorage.setItem(
      key,
      JSON.stringify({ scope: 'keyword', keyword: '점검' })
    );
    process.env.LIVE_PREFERENCES = value;
    render(await Live());
    streams[0].send(item, notice);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  }
);
