import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { StrictMode } from 'react';

import { filterPosts, messages, MessagesSchema } from '../model/messages';
import A2uiView from './A2uiView';

it('카탈로그에서 폼과 표를 만들고 검색 이벤트로 결과를 갱신한다', async () => {
  render(
    <StrictMode>
      <A2uiView />
    </StrictMode>
  );
  async function search(keyword: string, category: string) {
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '검색' })).toBeEnabled()
    );
    fireEvent.change(screen.getByRole('searchbox', { name: '제목 검색' }), {
      target: { value: keyword },
    });
    fireEvent.change(screen.getByRole('combobox', { name: '분류' }), {
      target: { value: category },
    });
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
  }

  const initial = await screen.findByRole('table', { name: '검색 결과 5건' });
  expect(within(initial).getAllByRole('row')).toHaveLength(6);

  await search('배포', '개발');
  const result = await screen.findByRole('table', { name: '검색 결과 1건' });
  expect(
    within(result).getByText('배포 전 확인할 세 가지')
  ).toBeInTheDocument();
  expect(
    within(result).queryByText('정기 배포 일정 안내')
  ).not.toBeInTheDocument();

  fireEvent.click(screen.getByText('A2UI 메시지와 이벤트 보기'));
  expect(screen.getByText(/"sourceComponentId": "root"/)).toHaveTextContent(
    '"name": "filterPosts"'
  );

  await search('없는 제목', '개발');
  expect(
    await screen.findByText(/일치하는 게시글이 없습니다/)
  ).toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();

  await search('', '전체');
  expect(
    await screen.findByRole('table', { name: '검색 결과 5건' })
  ).toBeInTheDocument();
});

it('잘못된 입력을 검색 이벤트로 전달하지 않는다', async () => {
  render(<A2uiView />);
  fireEvent.change(await screen.findByRole('searchbox'), {
    target: { value: '<script>' },
  });
  fireEvent.click(screen.getByRole('button', { name: '검색' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    '문자와 숫자, 공백만 입력해 주세요.'
  );
  expect(screen.queryByText(/최근 검색 이벤트/)).not.toBeInTheDocument();
});

it.each([
  { component: 'Link', url: 'https://example.com' },
  { label: '<b>검색</b>' },
  { label: 'javascript:alert(1)' },
  { label: { '@call': 'runScript' } },
  { label: { '@path': '/private' } },
  { actionName: 'other' },
  { id: 'untrusted' },
])('지원하지 않는 컴포넌트 속성을 거부한다 %j', patch => {
  const input = JSON.parse(JSON.stringify(messages));
  Object.assign(input[3].updateComponents.components[0], patch);
  expect(MessagesSchema.safeParse(input).success).toBe(false);
});

it('허용한 위치에서 온 검색 이벤트만 처리한다', () => {
  const event = {
    name: 'filterPosts',
    surfaceId: 'search',
    sourceComponentId: 'root',
    timestamp: '2026-06-17T11:23:00.000Z',
    context: { category: '전체', keyword: 'react' },
  };

  expect(filterPosts(event)?.response.updateDataModel.value).toHaveLength(1);
  expect(filterPosts({ ...event, name: 'deletePost' })).toBeNull();
  expect(filterPosts({ ...event, surfaceId: 'other' })).toBeNull();
  expect(filterPosts({ ...event, sourceComponentId: 'other' })).toBeNull();
  expect(filterPosts({ ...event, url: 'https://example.com' })).toBeNull();
  expect(
    filterPosts({ ...event, context: { ...event.context, category: '기타' } })
  ).toBeNull();
});
