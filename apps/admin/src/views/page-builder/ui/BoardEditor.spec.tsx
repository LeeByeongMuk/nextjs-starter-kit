/** @jest-environment jsdom */
import {
  type BoardLayout,
  BoardLayoutSchema,
  defaultBoard,
} from '@frontend-kit/core/board';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';

// Puck의 드래그 센서는 모듈을 불러올 때 ResizeObserver를 생성한다.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

window.matchMedia ??= media =>
  Object.assign(new EventTarget(), {
    media,
    matches: false,
    onchange: null,
    addListener() {},
    removeListener() {},
  });

const { default: BoardEditor } = await import('./BoardEditor');

const notices = Array.from({ length: 5 }, (_, index) => ({
  id: `notice-${index}`,
  title: `공지 ${index + 1}`,
  updatedAt: '2026-01-12T00:00:00.000Z',
}));

it('읽기 전용 화면은 공지 수를 지키고 사용자 입력을 HTML로 해석하지 않는다', () => {
  const initial: BoardLayout = {
    title: '공개 소식',
    blocks: [
      ...defaultBoard.layout.blocks,
      {
        id: 'root',
        kind: 'text',
        heading: '서비스 안내',
        body: '<img src="/test">',
      },
    ],
  };
  render(
    <BoardEditor
      readOnly
      initial={initial}
      notices={notices}
      onChange={() => {}}
    />
  );
  const preview = within(
    screen.getByRole('region', { name: '공지 홈 미리보기' })
  );
  expect(preview.getByRole('heading', { name: '공개 소식' })).toBeVisible();
  expect(preview.getAllByRole('listitem')).toHaveLength(4);
  expect(preview.queryByText('공지 5')).not.toBeInTheDocument();
  expect(preview.getByText('<img src="/test">')).toBeVisible();
  expect(preview.queryByRole('img')).not.toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
});

it('제목을 비운 상태도 전달하고 블록 추가·수정·이동·삭제를 저장용 데이터로 변환한다', async () => {
  let latest = defaultBoard.layout;
  render(
    <BoardEditor
      readOnly={false}
      initial={defaultBoard.layout}
      notices={notices}
      onChange={next => {
        latest = next;
      }}
    />
  );
  const title = await screen.findByLabelText('페이지 제목');
  fireEvent.change(title, { target: { value: '' } });
  await waitFor(() => expect(latest.title).toBe(''));
  expect(BoardLayoutSchema.safeParse(latest).success).toBe(false);
  fireEvent.change(title, { target: { value: '새 공지' } });
  await waitFor(() => expect(latest.title).toBe('새 공지'));
  fireEvent.click(screen.getByLabelText('본문 추가'));
  const heading = await screen.findByLabelText('제목');
  const added = latest.blocks.at(-1);
  expect(added?.kind).toBe('text');
  expect(BoardLayoutSchema.parse(latest)).toEqual(latest);
  fireEvent.change(heading, { target: { value: '새 제목' } });
  await waitFor(() =>
    expect(latest.blocks.at(-1)).toEqual({ ...added, heading: '새 제목' })
  );
  fireEvent.click(screen.getByLabelText('위로 이동'));
  await waitFor(() => expect(latest.blocks[2].id).toBe(added?.id));
  fireEvent.click(screen.getByText('블록 삭제'));
  await waitFor(() =>
    expect(latest.blocks).toEqual(defaultBoard.layout.blocks)
  );
});

it('선택한 공지 수와 링크 목적지를 바꾸고 원본 공지는 편집 데이터에 넣지 않는다', async () => {
  let latest = defaultBoard.layout;
  render(
    <BoardEditor
      readOnly={false}
      initial={latest}
      notices={notices}
      onChange={next => {
        latest = next;
      }}
    />
  );
  const selector = await screen.findByLabelText('편집할 블록');
  fireEvent.change(selector, { target: { value: '1' } });
  fireEvent.change(await screen.findByLabelText('표시할 공지 수'), {
    target: { value: '2' },
  });
  await waitFor(() =>
    expect(latest.blocks[1]).toEqual({
      ...defaultBoard.layout.blocks[1],
      count: 2,
    })
  );
  expect(screen.queryByText('공지 3')).not.toBeInTheDocument();
  fireEvent.change(selector, { target: { value: '2' } });
  fireEvent.change(await screen.findByLabelText('이동할 화면'), {
    target: { value: 'home' },
  });
  await waitFor(() =>
    expect(latest.blocks[2]).toEqual({
      ...defaultBoard.layout.blocks[2],
      destination: 'home',
    })
  );
  expect(BoardLayoutSchema.parse(latest)).toEqual(latest);
  fireEvent.click(screen.getByText('모바일'));
  expect(screen.getByText('모바일')).toHaveAttribute('aria-pressed', 'true');
});

it('블록을 12개까지 추가하면 추가 동작만 막고 기존 블록은 계속 수정할 수 있다', async () => {
  const blocks = Array.from({ length: 12 }, (_, i) => ({
    ...defaultBoard.layout.blocks[0],
    id: i === 0 ? 'root' : `block-${i}`,
  }));
  let latest: BoardLayout = { title: '모든 공지', blocks };
  render(
    <BoardEditor
      readOnly={false}
      initial={latest}
      notices={[]}
      onChange={next => {
        latest = next;
      }}
    />
  );
  expect(screen.getByLabelText('본문 추가')).toBeDisabled();
  fireEvent.change(screen.getByLabelText('편집할 블록'), {
    target: { value: '0' },
  });
  fireEvent.change(await screen.findByLabelText('배경'), {
    target: { value: 'plain' },
  });
  await waitFor(() =>
    expect(latest.blocks[0]).toEqual({ ...blocks[0], tone: 'plain' })
  );
  expect(latest.blocks[1].id).toBe('block-1');
  fireEvent.change(screen.getByLabelText('본문'), {
    target: { value: '새 안내' },
  });
  await waitFor(() =>
    expect(latest.blocks[0]).toMatchObject({ body: '새 안내' })
  );
  expect(BoardLayoutSchema.parse(latest)).toEqual(latest);
});
