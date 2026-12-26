import { NOTICE_PAGE_SIZE } from '@frontend-kit/core/notices';
import { server } from '@shared/api/mocks/testServer';
import { fireEvent, render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw/http';

import Home from '../page';
import Missing from './[id]/not-found';
import Detail from './[id]/page';
import List from './page';

const mockRefresh = jest.fn();
jest.mock('next/navigation', () => ({
  ...jest.requireActual('next/navigation'),
  useRouter: () => ({ refresh: mockRefresh }),
}));

const api = 'http://localhost:9090/api/notices';
const summary = {
  id: 'update-1',
  title: '서비스 점검 안내',
  updatedAt: '2026-05-31T23:30:00Z',
};
const notice = {
  ...summary,
  body: '오전 9시부터 점검합니다.\n<script>alert(1)</script>',
};

function list(page?: string | string[]) {
  return List({ searchParams: Promise.resolve({ page }) });
}

function detail(id = notice.id, page?: string) {
  return Detail({
    params: Promise.resolve({ id }),
    searchParams: Promise.resolve({ page }),
  });
}

test('시작 화면은 공지를 미리 조회하지 않고 목록으로 연결한다', () => {
  const fetch = jest.spyOn(globalThis, 'fetch');
  render(<Home />);
  expect(screen.getByRole('link', { name: '공지사항' })).toHaveAttribute(
    'href',
    '/notices'
  );
  expect(fetch).not.toHaveBeenCalled();
});

test('공개 목록의 현재 페이지와 상세 링크, 앞뒤 이동을 표시한다', async () => {
  const items = Array.from({ length: NOTICE_PAGE_SIZE }, (_, index) => ({
    ...summary,
    id: `update-${index}`,
    title: `공지 ${index}`,
  }));
  const fetch = jest.spyOn(globalThis, 'fetch');
  server.use(
    http.get(api, () => HttpResponse.json({ items, page: 2, total: 17 }))
  );
  render(await list('2'));
  expect(fetch).toHaveBeenCalledWith(
    api + '?page=2',
    expect.objectContaining({ redirect: 'error', cache: 'no-store' })
  );
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    '공지사항'
  );
  expect(screen.getAllByRole('listitem')).toHaveLength(NOTICE_PAGE_SIZE);
  expect(screen.getByText('총 17건')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: '공지 1' })).toHaveAttribute(
    'href',
    '/notices/update-1?page=2'
  );
  expect(screen.getByRole('link', { name: '이전 페이지' })).toHaveAttribute(
    'href',
    '/notices'
  );
  expect(screen.getByRole('link', { name: '다음 페이지' })).toHaveAttribute(
    'href',
    '/notices?page=3'
  );
});

test('마지막 페이지로 보정되면 이동 링크에도 보정된 값을 사용한다', async () => {
  server.use(
    http.get(api, () =>
      HttpResponse.json({ items: [summary], page: 2, total: 9 })
    )
  );
  render(await list('10'));
  expect(screen.getByRole('link', { name: summary.title })).toHaveAttribute(
    'href',
    '/notices/update-1?page=2'
  );
  expect(
    screen.queryByRole('link', { name: '다음 페이지' })
  ).not.toBeInTheDocument();
});

test.each([
  { page: undefined },
  { page: '0' },
  { page: '-1' },
  { page: '1e3' },
  { page: '9007199254740992' },
  { page: ['2', '3'] },
])(
  '페이지 번호가 없거나 유효하지 않으면 첫 페이지에서 빈 상태를 표시한다 %#',
  async ({ page }) => {
    const fetch = jest.spyOn(globalThis, 'fetch');
    server.use(
      http.get(api, () => HttpResponse.json({ items: [], page: 1, total: 0 }))
    );
    render(await list(page));
    expect(fetch).toHaveBeenCalledWith(api + '?page=1', expect.anything());
    expect(screen.getByRole('status')).toHaveTextContent(
      '아직 등록된 공지사항이 없습니다.'
    );
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  }
);

test('공지 본문을 텍스트로 표시하고 한국 표준시와 이전 목록 위치를 유지한다', async () => {
  const fetch = jest.spyOn(globalThis, 'fetch');
  server.use(http.get(api + '/update-1', () => HttpResponse.json(notice)));
  const { container } = render(await detail(notice.id, '2'));
  expect(fetch).toHaveBeenCalledWith(
    api + '/update-1',
    expect.objectContaining({ redirect: 'error', cache: 'no-store' })
  );
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    notice.title
  );
  expect(screen.getByText(/2026\. 06\. 01\./)).toHaveAttribute(
    'datetime',
    notice.updatedAt
  );
  expect(screen.getByRole('article').textContent).toContain(notice.body);
  expect(container.querySelector('script')).toBeNull();
  expect(
    screen.getByRole('link', { name: '목록으로 돌아가기' })
  ).toHaveAttribute('href', '/notices?page=2');
});

test.each(['../route', '%2Fhidden', 'bad?id=1', 'a'.repeat(129)])(
  '잘못된 상세 경로는 서버에 요청하기 전에 거부한다 %#',
  async id => {
    const fetch = jest.spyOn(globalThis, 'fetch');
    await expect(detail(id)).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
    expect(fetch).not.toHaveBeenCalled();
  }
);

test('공개되지 않은 공지는 전용 404 화면과 목록 링크를 제공한다', async () => {
  server.use(
    http.get(api + '/update-1', () => new HttpResponse(null, { status: 404 }))
  );
  await expect(detail()).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
  render(<Missing />);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    '공지사항을 찾을 수 없습니다.'
  );
  expect(
    screen.getByRole('link', { name: '목록으로 돌아가기' })
  ).toHaveAttribute('href', '/notices');
});

test.each([
  { ...notice, id: 'other' },
  { ...notice, published: false },
  { ...notice, body: '' },
])(
  '상세 응답의 공지와 요청이 다르거나 형식이 틀리면 본문을 노출하지 않는다 %#',
  async data => {
    server.use(http.get(api + '/update-1', () => HttpResponse.json(data)));
    render(await detail());
    expect(screen.getByRole('alert')).toHaveTextContent(
      '공지사항을 불러오지 못했습니다.'
    );
    expect(screen.queryByText(notice.title)).not.toBeInTheDocument();
  }
);

test.each([
  { items: [summary], page: 2, total: 9 },
  { items: [summary], page: 1, total: 0 },
  { items: [notice], page: 1, total: 1 },
])(
  '페이지나 목록 응답이 일치하지 않으면 조회 실패를 표시한다 %#',
  async data => {
    server.use(http.get(api, () => HttpResponse.json(data)));
    render(await list());
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText(summary.title)).not.toBeInTheDocument();
  }
);

test.each([
  { name: '목록', load: () => list('2') },
  { name: '상세', load: () => detail(notice.id, '2') },
])(
  'API 설정이 없으면 $name 화면에서 연결 방법과 시작 화면 링크를 제공한다',
  async ({ load }) => {
    const previous = process.env.APP_API_URL;
    const fetch = jest.spyOn(globalThis, 'fetch');
    delete process.env.APP_API_URL;
    try {
      render(await load());
      expect(fetch).not.toHaveBeenCalled();
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
        '공지사항 연결이 필요합니다.'
      );
      expect(
        screen.getByText(/서버에 공지 API 주소를 설정/)
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: '시작 화면' })).toHaveAttribute(
        'href',
        '/'
      );
      expect(
        screen.queryByRole('button', { name: '다시 시도' })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText(/APP_API_URL|localhost/)
      ).not.toBeInTheDocument();
    } finally {
      if (previous !== undefined) process.env.APP_API_URL = previous;
    }
  }
);

test('연결이 끊기면 현재 페이지에서 다시 시도할 수 있다', async () => {
  server.use(http.get(api + '/update-1', () => HttpResponse.error()));
  render(await detail(notice.id, '3'));
  expect(
    screen.getByRole('link', { name: '목록으로 돌아가기' })
  ).toHaveAttribute('href', '/notices?page=3');
  fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(mockRefresh).toHaveBeenCalledTimes(1);
});

test('읽기가 15초를 넘기면 요청을 취소하고 재시도를 안내한다', async () => {
  const timeout = new AbortController();
  jest.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(timeout.signal);
  server.use(
    http.get(api, () => {
      timeout.abort();
      return HttpResponse.json({ items: [summary], page: 1, total: 1 });
    })
  );
  render(await list());
  expect(AbortSignal.timeout).toHaveBeenCalledWith(15_000);
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '다시 시도' })).toBeEnabled();
});
