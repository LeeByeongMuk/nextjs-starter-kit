import { jest } from '@jest/globals';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router';

import type { DataListProps, ListPage } from '../model/types';
import DataList from './DataList';

const items = Array.from({ length: 19 }, (_, i) => ({
  id: String(i + 1),
  label: 'Item ' + (i + 1),
  type: i % 2 === 0 ? 'a' : 'b',
  rank: 19 - i,
}));

type Item = (typeof items)[number];
type LoadPage = NonNullable<DataListProps<Item>['loadPage']>;

function renderList(search = '', data = items, loadPage?: LoadPage) {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <DataList
            title="샘플 관리"
            noun="샘플"
            items={data}
            loadPage={loadPage}
            searchPlaceholder="항목 검색"
            searchText={item => item.label}
            columns={[
              {
                key: 'name',
                label: '이름',
                render: item => item.label,
                sortValue: item => item.label,
              },
              {
                key: 'rank',
                label: '순위',
                render: item => item.rank,
                sortValue: item => item.rank,
              },
              { key: 'type', label: '유형', render: item => item.type },
            ]}
            filters={[
              {
                key: 'type',
                label: '유형',
                getValue: item => item.type,
                options: [
                  { value: 'a', label: '첫째' },
                  { value: 'b', label: '둘째' },
                ],
              },
            ]}
          />
        ),
      },
    ],
    { initialEntries: ['/' + search] }
  );
  return { router, ...render(<RouterProvider router={router} />) };
}

function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}

const firstCell = () => screen.getAllByRole('cell')[0];

test('페이지와 정렬을 URL에 남기고 이름과 숫자 순으로 전체 결과를 정렬한다', async () => {
  const { router } = renderList('?source=sample');
  expect(screen.getByRole('button', { name: '이전 페이지' })).toBeDisabled();
  expect(screen.getAllByRole('row')).toHaveLength(9);
  click('다음 페이지');
  await screen.findByText('Item 9');
  expect(router.state.location.search).toBe('?source=sample&page=2');
  click('이전 페이지');
  await screen.findByText('Item 1');
  click('3페이지');
  await screen.findByText('Item 19');
  expect(screen.getByRole('button', { name: '다음 페이지' })).toBeDisabled();
  click('이름 정렬');
  await screen.findByText('Item 2');
  expect(router.state.location.search).toBe('?source=sample&sort=name');
  expect(screen.getAllByRole('columnheader')[0]).toHaveAttribute(
    'aria-sort',
    'ascending'
  );
  click('이름 정렬');
  await waitFor(() => expect(firstCell()).toHaveTextContent('Item 19'));
  expect(router.state.location.search).toContain('sort=-name');
  click('이름 정렬');
  await screen.findByText('Item 1');
  expect(router.state.location.search).toBe('?source=sample');
  click('순위 정렬');
  await waitFor(() => expect(firstCell()).toHaveTextContent('Item 19'));
});

test('검색어와 필터를 조합하고 뒤로 가기, 검색 결과 없음, 초기화를 처리한다', async () => {
  const { router } = renderList('?page=2&type=a');
  const field = screen.getByRole('searchbox');
  fireEvent.change(field, { target: { value: '  item 1  ' } });
  click('검색');
  await screen.findByText('Item 1');
  expect(router.state.location.search).toBe('?type=a&q=item+1');
  expect(screen.queryByText('Item 10')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('유형 필터'), {
    target: { value: 'b' },
  });
  await screen.findByText('Item 10');
  expect(screen.queryByText('Item 1')).not.toBeInTheDocument();
  await act(async () => {
    await router.navigate(-1);
  });
  expect(screen.getByLabelText('유형 필터')).toHaveValue('a');
  await act(async () => {
    await router.navigate(-1);
  });
  expect(field).toHaveValue('');
  expect(screen.getByRole('button', { name: '2페이지' })).toHaveAttribute(
    'aria-current',
    'page'
  );
  fireEvent.change(field, { target: { value: '검색되지 않는 항목' } });
  click('검색');
  await screen.findByText('검색 결과가 없습니다.');
  click('전체 목록 보기');
  await screen.findByText('Item 2');
  expect(field).toHaveValue('');
  fireEvent.change(field, { target: { value: '아직 제출하지 않음' } });
  click('조회 조건 초기화');
  expect(field).toHaveValue('');
  expect(router.state.location.search).toBe('');
});

test('잘못된 검색 조건은 무시하고 마지막 페이지를 초과하면 마지막 결과를 표시한다', async () => {
  renderList('?type=bad&mode=no&sort=type&page=9999');
  expect(firstCell()).toHaveTextContent('Item 17');
  expect(screen.getByLabelText('유형 필터')).toHaveValue('');
  expect(screen.getByRole('button', { name: '페이지' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  expect(screen.getAllByRole('columnheader')[2]).not.toHaveAttribute(
    'aria-sort'
  );
  click('조회 조건 초기화');
  await screen.findByText('Item 1');
});

test('관찰 기능이 없어도 버튼으로 다음 묶음을 추가하고 표시 방식을 바꾸면 처음으로 돌아간다', async () => {
  const { router } = renderList('?page=invalid');
  click('더 보기');
  await screen.findByRole('button', { name: '더 불러오기' });
  click('더 불러오기');
  await screen.findByText('Item 16');
  expect(screen.getByText('Item 1')).toBeInTheDocument();
  expect(router.state.location.search).toBe('?mode=more&page=2');
  click('더 불러오기');
  await screen.findByText('모두 불러왔습니다.');
  expect(screen.getAllByRole('row')).toHaveLength(20);
  click('페이지');
  await screen.findByRole('button', { name: '다음 페이지' });
  expect(screen.getAllByRole('row')).toHaveLength(9);
  expect(router.state.location.search).toBe('');
});

test.each(['로컬', '서버'])(
  '%s 목록 끝이 보이면 다음 행을 추가하고 필터를 바꾸면 첫 묶음으로 돌아간다',
  async mode => {
    let onChange: (visible: boolean) => void = () => {};
    const disconnect = jest.fn();
    const original = Object.getOwnPropertyDescriptor(
      window,
      'IntersectionObserver'
    );
    class Observer {
      observe = jest.fn();
      disconnect = disconnect;
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        onChange = visible => callback([{ isIntersecting: visible }]);
      }
    }
    Object.defineProperty(window, 'IntersectionObserver', {
      configurable: true,
      value: Observer,
    });
    try {
      const load = jest.fn<LoadPage>(async params =>
        serverPage(Number(params.get('page')))
      );
      const { router, unmount } =
        mode === '서버'
          ? renderList('?mode=more', [], load)
          : renderList('?mode=more');
      await screen.findByText('Item 1');
      const observeFirst = onChange;
      act(() => onChange(false));
      expect(screen.getAllByRole('row')).toHaveLength(9);
      act(() => observeFirst(true));
      await screen.findByText('Item 16');
      act(() => observeFirst(true));
      expect(disconnect).toHaveBeenCalled();
      fireEvent.change(screen.getByLabelText('유형 필터'), {
        target: { value: 'a' },
      });
      await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(9));
      expect(router.state.location.search).toBe('?mode=more&type=a');
      if (mode === '서버')
        expect(load.mock.calls.map(([params]) => params.get('page'))).toEqual([
          '1',
          '2',
          '1',
        ]);
      unmount();
    } finally {
      if (original)
        Object.defineProperty(window, 'IntersectionObserver', original);
      else Reflect.deleteProperty(window, 'IntersectionObserver');
    }
  }
);

test('데이터가 비어 있을 때는 페이지 이동이나 필터 초기화를 제안하지 않는다', () => {
  renderList('', []);
  expect(screen.getByText('등록된 샘플이 없습니다.')).toBeInTheDocument();
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  expect(screen.queryByText('전체 목록 보기')).not.toBeInTheDocument();
});

function serverPage(page: number, revision = '1'): ListPage<Item> {
  return {
    items: items.slice((page - 1) * 8, page * 8),
    total: items.length,
    page,
    revision,
  };
}

test('검증한 조회 조건만 보내고 서버의 순서, 총건수와 페이지를 그대로 표시한다', async () => {
  const load = jest.fn<LoadPage>(async params =>
    serverPage(Number(params.get('page')))
  );
  const { router } = renderList(
    '?source=other&post=7&q=++hello+&type=b&sort=-name&page=2',
    [],
    load
  );
  expect(screen.getByRole('status')).toHaveTextContent(
    '목록을 불러오는 중입니다.'
  );
  expect(screen.queryByText('등록된 샘플이 없습니다.')).not.toBeInTheDocument();
  await screen.findByText('Item 9');
  expect(Object.fromEntries(load.mock.calls[0][0])).toEqual({
    q: 'hello',
    type: 'b',
    sort: '-name',
    page: '2',
  });
  expect(firstCell()).toHaveTextContent('Item 9');
  expect(screen.getAllByRole('row')).toHaveLength(9);
  expect(screen.getByRole('status')).toHaveTextContent(
    '검색 결과 19건, 3페이지 중 2페이지'
  );
  click('다음 페이지');
  await screen.findByText('Item 19');
  expect(load).toHaveBeenCalledTimes(2);
  expect(screen.queryByText('Item 9')).not.toBeInTheDocument();
  click('순위 정렬');
  await screen.findByText('Item 1');
  expect(Object.fromEntries(load.mock.calls[2][0])).toEqual({
    q: 'hello',
    type: 'b',
    sort: 'rank',
    page: '1',
  });
  await act(async () => {
    await router.navigate(-1);
  });
  await screen.findByText('Item 19');
  expect(load.mock.calls[3][0].get('page')).toBe('3');
});

test('더 보기 직접 주소는 전체 페이지까지만 순차 복원하고 미지원 조건을 빼고 요청한다', async () => {
  const load = jest.fn<LoadPage>(async params =>
    serverPage(Number(params.get('page')))
  );
  renderList(
    '?mode=more&page=9007199254740991&type=none&sort=type&q=' +
      '가'.repeat(201),
    [],
    load
  );
  await screen.findByText('모두 불러왔습니다.');
  expect(screen.getAllByRole('row')).toHaveLength(20);
  expect(load.mock.calls.map(([params]) => Object.fromEntries(params))).toEqual(
    ['1', '2', '3'].map(page => ({ q: '가'.repeat(200), page }))
  );
  fireEvent.change(screen.getByLabelText('유형 필터'), {
    target: { value: 'a' },
  });
  await screen.findByRole('button', { name: '더 불러오기' });
  expect(screen.getAllByRole('row')).toHaveLength(9);
  expect(load.mock.calls[3][0].get('type')).toBe('a');
});

test('추가 조회가 실패해도 첫 묶음을 유지하고 실패한 페이지만 다시 요청한다', async () => {
  const delayed = Promise.withResolvers<ListPage<Item>>();
  const load = jest
    .fn<LoadPage>()
    .mockResolvedValueOnce(serverPage(1))
    .mockReturnValueOnce(delayed.promise)
    .mockResolvedValueOnce(serverPage(2));
  renderList('?mode=more', [], load);
  await screen.findByText('Item 1');
  click('더 불러오기');
  await screen.findByText('추가 항목을 불러오는 중입니다.');
  expect(screen.getByRole('button', { name: '더 불러오기' })).toBeDisabled();
  expect(screen.getByText('Item 1')).toBeInTheDocument();
  await act(async () => delayed.reject(new Error('요청 실패')));
  await screen.findByRole('alert');
  expect(screen.getByText('Item 1')).toBeInTheDocument();
  expect(load).toHaveBeenCalledTimes(2);
  click('다시 시도');
  await screen.findByText('Item 16');
  expect(screen.getByText('Item 1')).toBeInTheDocument();
  expect(load.mock.calls.map(([params]) => params.get('page'))).toEqual([
    '1',
    '2',
    '2',
  ]);
});

test.each([
  { reason: '첫 페이지에 있던 ID', page: 3 },
  { reason: '앞 페이지와 다른 총건수', page: 2 },
])(
  '같은 버전의 $reason는 추가하지 않고 해당 페이지부터 복구한다',
  async ({ page }) => {
    const invalid = serverPage(page);
    if (page === 3) invalid.items[0] = { ...invalid.items[0], id: items[0].id };
    else invalid.total -= 1;
    const load = jest.fn<LoadPage>(async params => {
      const requested = Number(params.get('page'));
      return requested === page ? invalid : serverPage(requested);
    });
    renderList('?mode=more&page=' + page, [], load);
    await screen.findByRole('alert');
    expect(screen.getAllByRole('row')).toHaveLength((page - 1) * 8 + 1);
    expect(screen.getByText('Item 1')).toBeInTheDocument();
    expect(load).toHaveBeenCalledTimes(page);
    load.mockResolvedValueOnce(serverPage(page));
    click('다시 시도');
    await screen.findByText(page === 3 ? 'Item 19' : 'Item 16');
    expect(load).toHaveBeenCalledTimes(page + 1);
    expect(load.mock.calls[page][0].get('page')).toBe(String(page));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  }
);

test.each<[string, ListPage<Item>]>([
  ['일부 행이 누락된 목록', { ...serverPage(1), items: items.slice(0, 7) }],
  ['마지막 페이지의 초과 행', { ...serverPage(3), items: items.slice(15) }],
  ['중복된 행', { ...serverPage(1), items: [items[0], ...items.slice(0, 7)] }],
  ['버전이 없는 목록', serverPage(1, '')],
])('%s은 표시하지 않고 같은 페이지를 다시 조회한다', async (_, invalid) => {
  const load = jest
    .fn<LoadPage>()
    .mockResolvedValueOnce(invalid)
    .mockResolvedValueOnce(serverPage(invalid.page));
  renderList('?page=' + invalid.page, [], load);
  await screen.findByRole('alert');
  expect(screen.queryByText(invalid.items[0].label)).not.toBeInTheDocument();
  click('다시 시도');
  await screen.findByText(serverPage(invalid.page).items[0].label);
  expect(load.mock.calls.map(([params]) => params.get('page'))).toEqual([
    String(invalid.page),
    String(invalid.page),
  ]);
});

test('더 보기의 중간 페이지에서 행이 빠지면 다음 묶음을 건너뛰지 않는다', async () => {
  const load = jest
    .fn<LoadPage>()
    .mockResolvedValueOnce(serverPage(1))
    .mockResolvedValueOnce({ ...serverPage(2), items: items.slice(8, 15) })
    .mockResolvedValueOnce(serverPage(2))
    .mockResolvedValueOnce(serverPage(3));
  renderList('?mode=more&page=3', [], load);
  await screen.findByRole('alert');
  expect(screen.getAllByRole('row')).toHaveLength(9);
  expect(load).toHaveBeenCalledTimes(2);
  click('다시 시도');
  await screen.findByText('Item 19');
  expect(screen.getAllByRole('row')).toHaveLength(20);
  expect(load.mock.calls.map(([params]) => params.get('page'))).toEqual([
    '1',
    '2',
    '2',
    '3',
  ]);
});

test('요청한 페이지가 있는데 다른 페이지가 오면 표시하지 않고 재시도한다', async () => {
  const load = jest
    .fn<LoadPage>()
    .mockResolvedValueOnce(serverPage(1))
    .mockResolvedValueOnce(serverPage(2));
  renderList('?page=2', [], load);
  await screen.findByRole('alert');
  expect(screen.queryByText('Item 1')).not.toBeInTheDocument();
  click('다시 시도');
  await screen.findByText('Item 9');
  expect(load.mock.calls.map(([params]) => params.get('page'))).toEqual([
    '2',
    '2',
  ]);
});

test('이전 요청을 취소하고 늦은 응답이 필터 결과를 바꾸지 않게 한다', async () => {
  const delayed = Promise.withResolvers<ListPage<Item>>();
  const load = jest
    .fn<LoadPage>()
    .mockReturnValueOnce(delayed.promise)
    .mockResolvedValueOnce({ items: [], total: 0, page: 1, revision: '1' })
    .mockResolvedValueOnce(serverPage(1));
  renderList('?page=9007199254740992', [], load);
  await waitFor(() => expect(load).toHaveBeenCalledTimes(1));
  expect(load.mock.calls[0][0].get('page')).toBe('1');
  fireEvent.change(screen.getByLabelText('유형 필터'), {
    target: { value: 'b' },
  });
  await screen.findByText('검색 결과가 없습니다.');
  expect(load.mock.calls[0][1].aborted).toBe(true);
  await act(async () => delayed.resolve(serverPage(2)));
  expect(screen.queryByText('Item 9')).not.toBeInTheDocument();
  click('전체 목록 보기');
  await screen.findByText('Item 1');
});

test('추가 조회 중 버전이 다르면 처음부터 한 번만 읽고 서로 다른 버전의 행을 섞지 않는다', async () => {
  const updated = serverPage(1, '2');
  updated.items[0] = { ...updated.items[0], label: '바뀐 첫 행' };
  const load = jest
    .fn<LoadPage>()
    .mockResolvedValueOnce(serverPage(1))
    .mockResolvedValueOnce(serverPage(2, '2'))
    .mockResolvedValueOnce(updated)
    .mockResolvedValueOnce(serverPage(2, '2'));
  renderList('?mode=more', [], load);
  await screen.findByText('Item 1');
  click('더 불러오기');
  await screen.findByText('바뀐 첫 행');
  expect(screen.queryByText('Item 1')).not.toBeInTheDocument();
  expect(screen.getByText('Item 16')).toBeInTheDocument();
  expect(load.mock.calls.map(([params]) => params.get('page'))).toEqual([
    '1',
    '2',
    '1',
    '2',
  ]);
});

test('매번 버전이 바뀌는 경우 자동 재요청을 멈추고 수동 재시도로 복구한다', async () => {
  let version = 0;
  const load = jest.fn<LoadPage>(async params =>
    serverPage(Number(params.get('page')), String(++version))
  );
  renderList('?mode=more&page=2', [], load);
  await screen.findByRole('alert');
  expect(load).toHaveBeenCalledTimes(4);
  load.mockImplementation(async params =>
    serverPage(Number(params.get('page')))
  );
  click('다시 시도');
  await screen.findByText('Item 16');
  expect(load).toHaveBeenCalledTimes(6);
});

test('행이 렌더된 뒤 알리고 콜백이 바뀌어도 갱신 키가 바뀔 때만 다시 읽는다', async () => {
  const ready = jest.fn(() => firstCell().textContent);
  const load = jest
    .fn<LoadPage>()
    .mockResolvedValueOnce(serverPage(3))
    .mockResolvedValueOnce({ ...serverPage(1), total: 8 });
  function list(refreshKey: number) {
    return (
      <MemoryRouter initialEntries={['/?page=9999']}>
        <DataList<Item>
          title="샘플 관리"
          noun="샘플"
          items={[]}
          searchPlaceholder="항목 검색"
          searchText={item => item.label}
          filters={[]}
          columns={[{ key: 'name', label: '이름', render: item => item.label }]}
          loadPage={(params, signal) => load(params, signal)}
          refreshKey={refreshKey}
          onRowsReady={() => ready()}
        />
      </MemoryRouter>
    );
  }
  const { rerender } = render(list(0));
  await screen.findByText('Item 17');
  expect(screen.getByRole('button', { name: '3페이지' })).toHaveAttribute(
    'aria-current',
    'page'
  );
  rerender(list(0));
  expect(load).toHaveBeenCalledTimes(1);
  rerender(list(1));
  await screen.findByText('Item 1');
  expect(ready.mock.results.map(result => result.value)).toEqual([
    'Item 17',
    'Item 1',
  ]);
  expect(load).toHaveBeenCalledTimes(2);
});

test('첫 요청 실패를 빈 목록과 구분하고 직접 재시도해 복구한다', async () => {
  const load = jest
    .fn<LoadPage>()
    .mockRejectedValueOnce(new Error('실패'))
    .mockResolvedValueOnce({ items: [], total: 0, page: 1, revision: '1' });
  renderList('', [], load);
  await screen.findByRole('alert');
  expect(screen.queryByText('등록된 샘플이 없습니다.')).not.toBeInTheDocument();
  expect(load).toHaveBeenCalledTimes(1);
  click('다시 시도');
  await screen.findByText('등록된 샘플이 없습니다.');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.queryByText('전체 목록 보기')).not.toBeInTheDocument();
  expect(load).toHaveBeenCalledTimes(2);
});
