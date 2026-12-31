import { defaultBoard } from '@frontend-kit/core/board';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

const api = 'http://127.0.0.1:5173';
const variable = 'EXPO_PUBLIC_NOTICE_API_URL';
const original = process.env[variable];
const button = (name: string) => screen.getByRole('button', { name });
const response = (value: unknown) => new Response(JSON.stringify(value));
const item = {
  id: 'new-3',
  title: '이번 주 안내',
  updatedAt: '2026-12-26T03:00:00Z',
};
const notices = { page: 1, total: 1, items: [item] };
const feed = { ...defaultBoard, notices };

beforeEach(() => {
  process.env[variable] = api;
});

afterEach(() => {
  if (original === undefined) delete process.env[variable];
  else process.env[variable] = original;
  jest.restoreAllMocks();
});

test('홈에서 공지 홈과 상세를 열고 인증 없이 조회한다', async () => {
  const fetch = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(response(feed))
    .mockResolvedValueOnce(
      response({ ...item, body: '오전 9시부터 점검합니다.' })
    );
  const app = await renderRouter('./src/app', { initialUrl: '/' });
  await fireEvent.press(button('공지 홈'));
  expect(app.getPathname()).toBe('/board');
  expect(fetch).toHaveBeenCalledWith(
    api + '/api/board',
    expect.objectContaining({ credentials: 'omit' })
  );
  expect(screen.getByText('새 소식')).toBeVisible();
  await fireEvent.press(screen.getByRole('link', { name: item.title }));
  expect(app.getPathname()).toBe('/notices/new-3');
  expect(screen.getByText('오전 9시부터 점검합니다.')).toBeVisible();
});

test('잘못된 구성은 표시하지 않고 재시도한 다음 전체 목록으로 이동한다', async () => {
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(response({ ...feed, action: 'delete' }))
    .mockResolvedValueOnce(response(feed))
    .mockResolvedValueOnce(response(notices));
  const app = await renderRouter('./src/app', { initialUrl: '/board' });
  expect(screen.queryByText(item.title)).toBeNull();
  await fireEvent.press(button('다시 시도'));
  await fireEvent.press(button('모든 공지 보기'));
  expect(app.getPathname()).toBe('/notices');
  expect(screen.getByRole('link', { name: item.title })).toBeVisible();
});

test('새로고침하면 변경한 안내와 빈 목록이 반영되고 편집 화면으로 돌아간다', async () => {
  const layout = {
    title: '소식지',
    blocks: [
      { kind: 'text', id: 'open', heading: '운영 안내', body: '주말 휴무' },
      { kind: 'notices', id: 'items', heading: '중요 공지', count: 1 },
      { kind: 'link', id: 'back', label: '처음으로', destination: 'home' },
    ],
  };
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(response(feed))
    .mockResolvedValueOnce(
      response({
        revision: 1,
        layout,
        notices: { page: 1, total: 0, items: [] },
      })
    );
  const app = await renderRouter('./src/app', { initialUrl: '/board' });
  await fireEvent.press(button('새로고침'));
  expect(screen.getByText('주말 휴무')).toBeVisible();
  expect(screen.getByText('아직 공개된 공지가 없습니다.')).toBeVisible();
  expect(screen.queryByText(item.title)).toBeNull();
  await fireEvent.press(button('처음으로'));
  expect(app.getPathname()).toBe('/');
});

test('서버가 없으면 기본 구성을 표시하고 요청을 생략한다', async () => {
  delete process.env[variable];
  const fetch = jest.spyOn(globalThis, 'fetch');
  await renderRouter('./src/app', { initialUrl: '/board' });
  expect(screen.getByText(/기본 구성 미리보기/)).toBeVisible();
  expect(screen.queryByText('새로고침')).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});
