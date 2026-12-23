import { jest } from '@jest/globals';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

import DataList from './DataList';

const items = Array.from({ length: 19 }, (_, i) => ({
  id: String(i + 1),
  label: 'Item ' + (i + 1),
  type: i % 2 === 0 ? 'a' : 'b',
  rank: 19 - i,
}));

function renderList(search = '', data = items) {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <DataList
            title="샘플 관리"
            noun="샘플"
            items={data}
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

test('목록 끝이 보이면 다음 행을 추가하고 필터를 바꾸면 첫 묶음으로 돌아간다', async () => {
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
    const { router, unmount } = renderList('?mode=more');
    act(() => onChange(false));
    expect(screen.getAllByRole('row')).toHaveLength(9);
    act(() => onChange(true));
    await screen.findByText('Item 16');
    expect(disconnect).toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('유형 필터'), {
      target: { value: 'a' },
    });
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(9));
    expect(router.state.location.search).toBe('?mode=more&type=a');
    unmount();
  } finally {
    if (original)
      Object.defineProperty(window, 'IntersectionObserver', original);
    else Reflect.deleteProperty(window, 'IntersectionObserver');
  }
});

test('데이터가 비어 있을 때는 페이지 이동이나 필터 초기화를 제안하지 않는다', () => {
  renderList('', []);
  expect(screen.getByText('등록된 샘플이 없습니다.')).toBeInTheDocument();
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  expect(screen.queryByText('전체 목록 보기')).not.toBeInTheDocument();
});
