import { defaultBoard } from '@frontend-kit/core/board';
import { server } from '@shared/api/mocks/testServer';
import { fireEvent, render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw/http';

import Home from '../page';
import Board from './page';

const mockRefresh = jest.fn();
jest.mock('next/server', () => ({
  ...jest.requireActual('next/server'),
  connection: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('next/navigation', () => ({
  ...jest.requireActual('next/navigation'),
  useRouter: () => ({ refresh: mockRefresh }),
}));

const api = 'http://localhost:9090/api/board';
const entry = {
  id: 'new-1',
  title: '정기 점검',
  updatedAt: '2026-12-14T05:00:00Z',
};
const empty = { items: [], total: 0, page: 1 };
const feed = {
  ...defaultBoard,
  notices: { items: [entry], total: 1, page: 1 },
};

test('시작 화면에서 공지 홈을 열고 게시된 구성으로 목록과 상세에 연결한다', async () => {
  const home = render(<Home />);
  expect(screen.getByRole('link', { name: '공지 홈' })).toHaveAttribute(
    'href',
    '/board'
  );
  home.unmount();
  server.use(http.get(api, () => HttpResponse.json(feed)));
  render(await Board());
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    '공지 홈'
  );
  expect(screen.getByRole('link', { name: entry.title })).toHaveAttribute(
    'href',
    '/notices/new-1'
  );
  expect(screen.getByRole('link', { name: '모든 공지 보기' })).toHaveAttribute(
    'href',
    '/notices'
  );
  fireEvent.click(screen.getByRole('button', { name: '새로고침' }));
  expect(mockRefresh).toHaveBeenCalled();
});

test('서버에 저장된 본문을 텍스트로 표시하고 빈 목록을 알린다', async () => {
  const layout = {
    title: '운영 소식',
    blocks: [
      {
        id: 'hello',
        kind: 'text',
        heading: '반갑습니다',
        body: '<em>안내문</em>',
      },
      { id: 'list', kind: 'notices', heading: '이번 달', count: 1 },
      { id: 'back', kind: 'link', label: '처음으로', destination: 'home' },
    ],
  };
  server.use(
    http.get(api, () => HttpResponse.json({ ...feed, layout, notices: empty }))
  );
  render(await Board());
  expect(screen.getAllByRole('heading').map(item => item.textContent)).toEqual([
    '운영 소식',
    '반갑습니다',
    '이번 달',
  ]);
  expect(screen.getByText('<em>안내문</em>')).toBeInTheDocument();
  expect(screen.getByText('아직 공개된 공지가 없습니다.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: '처음으로' })).toHaveAttribute(
    'href',
    '/'
  );
});

test.each([400, 200])(
  '오류와 임의 필드를 차단하고 재시도를 제공한다 (%i)',
  async status => {
    server.use(
      http.get(api, () =>
        HttpResponse.json({ ...feed, secret: '미공개' }, { status })
      )
    );
    render(await Board());
    expect(screen.getByRole('alert')).toHaveTextContent('불러오지 못했습니다');
    expect(screen.queryByText(/미공개|정기 점검/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(mockRefresh).toHaveBeenCalled();
  }
);

test('서버가 없으면 요청을 보내지 않고 기본 구성으로 미리 본다', async () => {
  const previous = process.env.APP_API_URL;
  delete process.env.APP_API_URL;
  try {
    const fetch = jest.spyOn(globalThis, 'fetch');
    render(await Board());
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('미리보기');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  } finally {
    if (previous !== undefined) process.env.APP_API_URL = previous;
  }
});
