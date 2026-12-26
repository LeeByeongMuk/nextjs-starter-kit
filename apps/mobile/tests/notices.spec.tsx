import NoticeListRoute from '@app/notices';
import { NOTICE_PAGE_SIZE } from '@frontend-kit/core/notices';
import {
  act,
  fireEvent,
  renderRouter,
  screen,
  testRouter,
} from 'expo-router/testing-library';
import { Dimensions, useColorScheme } from 'react-native';

const api = 'http://127.0.0.1:5173';
const variable = 'EXPO_PUBLIC_NOTICE_API_URL';
const original = process.env[variable];
const button = (name: string) => screen.getByRole('button', { name });
const link = (name: string) => screen.getByRole('link', { name });
const announce = (name: string) => screen.findByRole('header', { name });
const render = (initialUrl = '/notices') =>
  renderRouter('./src/app', { initialUrl });
const response = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });
const fetchMock = () =>
  jest
    .spyOn(globalThis, 'fetch')
    .mockRejectedValue(new Error('서버 내부 정보'));
const summary = (index: number) => ({
  id: 'news-' + index,
  title: '운영 소식 ' + index,
  updatedAt: '2026-12-01T03:00:00.000Z',
});
const first = {
  items: Array.from({ length: NOTICE_PAGE_SIZE }, (_, index) =>
    summary(index + 1)
  ),
  page: 1,
  total: NOTICE_PAGE_SIZE + 1,
};
const last = summary(first.total);
const second = { items: [last], page: 2, total: first.total };
const detail = {
  ...last,
  body: '<b>점검 안내</b>\nhttps://example.com/notice',
};
const empty = { items: [], page: 1, total: 0 };

beforeEach(() => {
  process.env[variable] = api + '/';
});

afterEach(() => {
  if (original === undefined) delete process.env[variable];
  else process.env[variable] = original;
  jest.mocked(useColorScheme).mockReturnValue('light');
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('편집 중 공지 목록과 상세를 열고 같은 페이지와 편집 내용으로 돌아온다', async () => {
  const request = fetchMock()
    .mockResolvedValueOnce(response(first))
    .mockResolvedValueOnce(response(second))
    .mockResolvedValueOnce(response(detail));
  const app = await render('/');
  await fireEvent.changeText(
    screen.getByLabelText('서비스 이름'),
    '편집 중인 이름'
  );
  await fireEvent.press(button('공지사항'));
  expect(app.getPathname()).toBe('/notices');
  expect(button('이전 페이지')).toBeDisabled();
  expect(screen.getAllByRole('link')).toHaveLength(NOTICE_PAGE_SIZE);
  expect(request).toHaveBeenCalledWith(
    api + '/api/notices?page=1',
    expect.objectContaining({
      credentials: 'omit',
      headers: { Accept: 'application/json' },
      signal: expect.anything(),
    })
  );
  await fireEvent.press(button('다음 페이지'));
  expect(app.getSearchParams()).toEqual({ page: '2' });
  expect(button('다음 페이지')).toBeDisabled();
  expect(link(last.title)).toHaveProp(
    'accessibilityHint',
    expect.stringContaining('수정')
  );
  await fireEvent.press(link(last.title));
  expect(app.getPathname()).toBe('/notices/' + last.id);
  expect(request.mock.calls.map(([url]) => url)).toEqual([
    api + '/api/notices?page=1',
    api + '/api/notices?page=2',
    api + '/api/notices/' + last.id,
  ]);
  expect(await announce(last.title)).toBeOnTheScreen();
  expect(screen.getByText(/<b>점검 안내<\/b>/)).toHaveProp('selectable', true);
  expect(screen.queryByRole('link')).toBeNull();
  await fireEvent.press(button('공지 목록으로'));
  expect(app.getPathnameWithParams()).toBe('/notices?page=2');
  expect(link(last.title)).toBeOnTheScreen();
  await testRouter.back('/');
  expect(screen.getByLabelText('서비스 이름')).toHaveDisplayValue(
    '편집 중인 이름'
  );
});

test('공지 화면을 다시 열면 주소의 페이지를 유지하고 실패 전의 정보를 노출하지 않는다', async () => {
  const request = fetchMock().mockResolvedValueOnce(response(second));
  let unavailable = true;
  const app = await renderRouter(
    {
      appDir: './src/app',
      overrides: {
        'notices/index': function RetryableNotices() {
          if (unavailable) throw new Error('공지 화면 내부 오류');
          return <NoticeListRoute />;
        },
      },
    },
    { initialUrl: '/notices?page=2' }
  );
  const retry = await screen.findByRole('button', { name: '다시 시도' });
  expect(request).not.toHaveBeenCalled();
  expect(screen.queryByText(/내부 오류/)).toBeNull();
  unavailable = false;
  await fireEvent.press(retry);
  expect(link(last.title)).toBeOnTheScreen();
  expect(app.getPathnameWithParams()).toBe('/notices?page=2');
  expect(request).toHaveBeenCalledWith(
    api + '/api/notices?page=2',
    expect.anything()
  );
});

test('작은 화면과 큰 글자에서 다음 페이지를 확인하고 시스템 뒤로 가기와 이전 페이지를 사용한다', async () => {
  jest.mocked(useColorScheme).mockReturnValue('dark');
  jest
    .spyOn(Dimensions, 'get')
    .mockReturnValue({ width: 320, height: 540, scale: 2, fontScale: 2 });
  fetchMock()
    .mockResolvedValueOnce(response(second))
    .mockResolvedValueOnce(response(detail))
    .mockResolvedValueOnce(response(first));
  await render('/notices?page=2');
  const row = link(last.title);
  await fireEvent(row, 'focus');
  await fireEvent(row, 'blur');
  await fireEvent.press(row);
  expect(await announce(last.title)).toBeOnTheScreen();
  await testRouter.back('/notices?page=2');
  await fireEvent.press(button('이전 페이지'));
  expect(button('이전 페이지')).toBeDisabled();
  expect(link(first.items[0].title)).toBeOnTheScreen();
});

test('범위를 넘은 요청은 서버가 보정한 마지막 페이지를 기준으로 이동한다', async () => {
  const request = fetchMock()
    .mockResolvedValueOnce(response(second))
    .mockResolvedValueOnce(response(first));
  await render('/notices?page=3');
  expect(screen.getByText('2 / 2 페이지')).toBeOnTheScreen();
  expect(button('다음 페이지')).toBeDisabled();
  await fireEvent.press(button('이전 페이지'));
  expect(request.mock.calls[1][0]).toBe(api + '/api/notices?page=1');
  expect(button('이전 페이지')).toBeDisabled();
});

test('마지막 공지가 삭제되면 새로고침 후 남은 공지 목록을 표시한다', async () => {
  fetchMock()
    .mockResolvedValueOnce(response(second))
    .mockResolvedValueOnce(response({ ...first, total: NOTICE_PAGE_SIZE }));
  await render('/notices?page=2');
  expect(link(last.title)).toBeOnTheScreen();
  await fireEvent.press(button('새로고침'));
  expect(screen.getAllByRole('link')).toHaveLength(NOTICE_PAGE_SIZE);
  expect(screen.queryByRole('button', { name: '다음 페이지' })).toBeNull();
});

test('빈 목록을 새로고침하면 새 공지를 가져오고 상세 본문도 다시 조회할 수 있다', async () => {
  fetchMock()
    .mockResolvedValueOnce(response(empty))
    .mockResolvedValueOnce(response({ items: [last], page: 1, total: 1 }))
    .mockResolvedValueOnce(response(detail))
    .mockResolvedValueOnce(response({ ...detail, body: '변경된 안내문' }));
  await render();
  expect(screen.getByText('아직 공개된 공지가 없습니다.')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: '다음 페이지' })).toBeNull();
  await fireEvent.press(button('새로고침'));
  await fireEvent.press(link(last.title));
  await fireEvent.press(button('새로고침'));
  expect(screen.getByText('변경된 안내문')).toBeOnTheScreen();
});

test.each([
  undefined,
  'file:///tmp/local',
  'https://user:secret@example.com',
  'https://example.com/private?key=secret',
  'http://:bad',
])('공지 서버 주소가 없거나 잘못되면 요청하지 않는다 (%s)', async value => {
  if (value === undefined) delete process.env[variable];
  else process.env[variable] = value;
  const request = fetchMock();
  const app = await render();
  expect(await announce('공지 서버가 설정되지 않았습니다')).toBeOnTheScreen();
  expect(request).not.toHaveBeenCalled();
  expect(screen.queryByText(/secret/)).toBeNull();
  await fireEvent.press(button('편집 화면으로'));
  expect(app.getPathname()).toBe('/');
});

test.each(['0', '-1', '1.5', '01', '1e2', '9007199254740992', '1&page=2'])(
  '잘못된 페이지 %s를 차단하고 첫 페이지로 돌아갈 수 있다',
  async page => {
    const request = fetchMock().mockResolvedValueOnce(response(first));
    await render('/notices?page=' + page);
    expect(await announce('공지 주소가 올바르지 않습니다')).toBeOnTheScreen();
    expect(request).not.toHaveBeenCalled();
    await fireEvent.press(button('첫 페이지 보기'));
    expect(request).toHaveBeenCalledTimes(1);
    expect(link(first.items[0].title)).toBeOnTheScreen();
  }
);

test.each(['bad.value', 'a'.repeat(129)])(
  '올바르지 않은 공지 ID로 요청하지 않는다 (%s)',
  async id => {
    const request = fetchMock().mockResolvedValueOnce(response(empty));
    const app = await render('/notices/' + id);
    expect(await announce('공지 주소가 올바르지 않습니다')).toBeOnTheScreen();
    expect(request).not.toHaveBeenCalled();
    await fireEvent.press(button('공지 목록으로'));
    expect(app.getPathname()).toBe('/notices');
  }
);

test('바로 연 공지가 사라지면 응답 내용을 노출하지 않고 목록으로 이동한다', async () => {
  fetchMock()
    .mockResolvedValueOnce(response({ message: '서버 내부 정보' }, 404))
    .mockResolvedValueOnce(response(first));
  const app = await render('/notices/removed');
  expect(await announce('공지를 찾을 수 없습니다')).toBeOnTheScreen();
  expect(screen.queryByText(/서버 내부 정보/)).toBeNull();
  await fireEvent.press(button('공지 목록으로'));
  expect(app.getPathname()).toBe('/notices');
  expect(link(first.items[0].title)).toBeOnTheScreen();
});

test('네트워크 오류와 서버 실패를 재시도하고 원본 오류를 노출하지 않는다', async () => {
  fetchMock()
    .mockRejectedValueOnce(new Error('서버 내부 정보'))
    .mockResolvedValueOnce(response({ error: '서버 내부 정보' }, 500))
    .mockResolvedValueOnce(response(first));
  await render();
  expect(await announce('공지를 불러오지 못했습니다')).toBeOnTheScreen();
  await fireEvent.press(button('다시 시도'));
  expect(screen.queryByText(/서버 내부 정보/)).toBeNull();
  await fireEvent.press(button('다시 시도'));
  expect(link(first.items[0].title)).toBeOnTheScreen();
});

test('목록의 페이지나 응답 형식이 잘못되면 내용을 표시하지 않고 다시 조회한다', async () => {
  fetchMock()
    .mockResolvedValueOnce(response(second))
    .mockResolvedValueOnce(
      response({ ...first, privateData: '서버 내부 정보' })
    )
    .mockResolvedValueOnce(new Response('서버 내부 정보'))
    .mockResolvedValueOnce(response(first));
  await render();
  for (let attempt = 0; attempt < 3; attempt++) {
    expect(await announce('공지 내용을 확인할 수 없습니다')).toBeOnTheScreen();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByText(/서버 내부 정보/)).toBeNull();
    await fireEvent.press(button('다시 시도'));
  }
  expect(link(first.items[0].title)).toBeOnTheScreen();
});

test('요청한 상세 ID와 다른 본문은 노출하지 않는다', async () => {
  fetchMock()
    .mockResolvedValueOnce(
      response({ ...detail, id: 'other', body: '다른 본문' })
    )
    .mockResolvedValueOnce(response(detail));
  await render('/notices/' + last.id);
  expect(await announce('공지 내용을 확인할 수 없습니다')).toBeOnTheScreen();
  expect(screen.queryByText('다른 본문')).toBeNull();
  await fireEvent.press(button('다시 시도'));
  expect(await announce(last.title)).toBeOnTheScreen();
});

test('15초 뒤 요청을 중단하고 재시도한 뒤 도착한 이전 응답을 무시한다', async () => {
  const late = Promise.withResolvers<Response>();
  const request = fetchMock()
    .mockReturnValueOnce(late.promise)
    .mockResolvedValueOnce(response(first));
  await render();
  expect(
    screen.getByRole('progressbar', { name: '공지를 불러오는 중', busy: true })
  ).toBeOnTheScreen();
  const signal = request.mock.calls[0][1]?.signal;
  await act(async () => {
    jest.advanceTimersByTime(14999);
  });
  expect(signal?.aborted).toBe(false);
  await act(async () => {
    jest.advanceTimersByTime(1);
  });
  expect(signal?.aborted).toBe(true);
  expect(await announce('서버 응답이 늦어지고 있습니다')).toBeOnTheScreen();
  await fireEvent.press(button('다시 시도'));
  await act(async () => {
    late.resolve(response(empty));
  });
  expect(link(first.items[0].title)).toBeOnTheScreen();
});

test('목록을 닫으면 진행 중인 요청도 중단한다', async () => {
  const request = fetchMock().mockReturnValueOnce(new Promise(() => {}));
  await render();
  const signal = request.mock.calls[0][1]?.signal;
  await testRouter.back('/');
  expect(signal?.aborted).toBe(true);
});
