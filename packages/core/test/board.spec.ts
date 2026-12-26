import {
  type BoardFeed,
  BoardFeedSchema,
  BoardLayoutSchema,
  boardSpec,
  defaultBoard,
} from '@frontend-kit/core/board';

const items = ['a', 'b'].map(id => ({
  id,
  title: id,
  updatedAt: '2026-12-21T03:00:00.000Z',
}));
const feed: BoardFeed = {
  ...defaultBoard,
  notices: { page: 1, items, total: 2 },
};
const list = { id: 'posts', kind: 'notices', heading: '신규', count: 1 };

test('게시한 순서와 공개 공지의 표시 개수만 트리에 반영한다', () => {
  const { root, elements } = boardSpec(feed);
  expect(elements[root].children).toEqual([
    'block-intro',
    'block-latest',
    'block-all',
  ]);
  expect(elements['block-latest'].props.items).toEqual(items);
  const layout = BoardLayoutSchema.parse({
    title: '소식지',
    blocks: [
      list,
      { id: '__proto__', kind: 'text', heading: '기타', body: '안내' },
    ],
  });
  const spec = boardSpec({ ...feed, layout });
  expect(spec.elements['block-posts'].props.items).toEqual(items.slice(0, 1));
  expect(spec.elements['block-__proto__'].type).toBe('text');
});

test('빈 구성·중복 키·임의 동작과 범위 밖 값은 렌더링 전에 거부한다', () => {
  for (const blocks of [
    [],
    [list, list],
    Array.from({ length: 13 }, (_, index) => ({ ...list, id: String(index) })),
    [{ ...list, id: '../bad' }],
    [{ ...list, heading: ' ' }],
    [{ ...list, count: 9 }],
    [{ ...list, kind: 'html' }],
    [{ ...list, on: { press: 'delete' } }],
    [{ ...list, heading: { $state: '/author' } }],
    [
      {
        id: 'a',
        kind: 'link',
        label: '외부',
        destination: 'https://example.org',
      },
    ],
  ]) {
    expect(BoardLayoutSchema.safeParse({ title: '공지', blocks }).success).toBe(
      false
    );
  }
});

test('미게시 정보와 공지의 본문, 첫 장 이외의 목록을 거부한다', () => {
  expect(
    BoardFeedSchema.safeParse({ ...feed, draft: feed.layout }).success
  ).toBe(false);
  expect(
    BoardFeedSchema.safeParse({
      ...feed,
      notices: {
        ...feed.notices,
        items: [{ ...items[0], body: '본문' }, items[1]],
      },
    }).success
  ).toBe(false);
  expect(
    BoardFeedSchema.safeParse({
      ...feed,
      notices: { ...feed.notices, page: 2, total: 10 },
    }).success
  ).toBe(false);
  expect(
    boardSpec({ ...feed, notices: { page: 1, total: 0, items: [] } }).elements[
      'block-latest'
    ].props.items
  ).toEqual([]);
});
