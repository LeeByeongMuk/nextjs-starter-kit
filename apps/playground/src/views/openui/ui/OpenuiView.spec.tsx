import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';

import {
  CHUNK_BYTES,
  createInputs,
  type Engine,
  INTERVAL_MS,
  posts,
  readAction,
  readMessage,
  readText,
} from '../model/inputs';
import OpenuiView from './OpenuiView';

const inputs = createInputs(false);
const engines = ['OpenUI', 'A2UI'] as const;
const ticks = Math.ceil(
  Math.max(inputs.OpenUI.length, inputs.A2UI.length) / CHUNK_BYTES
);

function advance(count: number) {
  for (let i = 0; i < count; i += 1) {
    act(() => jest.advanceTimersByTime(INTERVAL_MS));
  }
}

function panel(name: Engine) {
  return within(screen.getByRole('region', { name }));
}

function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

it('두 SDK에 같은 속도로 원문을 보내고 첫 글과 모든 글의 표시 시간을 측정한다', () => {
  render(
    <StrictMode>
      <OpenuiView />
    </StrictMode>
  );
  advance(1);
  for (const engine of engines) {
    expect(
      screen.getByRole('progressbar', { name: `${engine} 수신량` })
    ).toHaveValue(CHUNK_BYTES);
    expect(panel(engine).queryByRole('button')).not.toBeInTheDocument();
  }
  advance(3);
  expect(
    panel('OpenUI').getByRole('button', { name: /정기 점검/ })
  ).toBeDisabled();
  expect(panel('A2UI').queryByRole('button')).not.toBeInTheDocument();
  advance(4);
  expect(
    panel('A2UI').getByRole('button', { name: /정기 점검/ })
  ).toBeDisabled();
  expect(panel('OpenUI').queryByText(/다크 모드에서/)).not.toBeInTheDocument();
  advance(ticks - 8);
  expect(screen.getByRole('status')).toHaveTextContent('전송 완료');
  fireEvent.click(screen.getByText('측정 방법과 입력 원문'));

  for (const engine of engines) {
    const cells = within(
      screen.getByRole('row', { name: new RegExp(engine) })
    ).getAllByRole('cell');
    const source = readText(inputs[engine], inputs[engine].length);
    expect(
      screen.getByText(
        (_, el) => el?.tagName === 'PRE' && el.textContent === source
      )
    ).toBeInTheDocument();
    expect(cells[0]).toHaveTextContent(
      `${new TextEncoder().encode(source).length.toLocaleString('ko-KR')} B`
    );
    const first = Number(cells[1].textContent?.replace(/\D/g, ''));
    const complete = Number(cells[2].textContent?.replace(/\D/g, ''));
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(complete);
    expect(complete).toBe(
      Math.ceil(inputs[engine].length / CHUNK_BYTES) * INTERVAL_MS
    );
    expect(panel(engine).getAllByRole('button')).toHaveLength(posts.length);
    for (const row of posts) {
      const button = panel(engine).getByRole('button', {
        name: `${row.category} ${row.title}`,
      });
      fireEvent.click(button);
      expect(button).toHaveAttribute('aria-expanded', 'true');
      expect(panel(engine).getByText(row.body)).toBeVisible();
      expect(
        screen.getByRole('heading', { name: `${engine} 최근 이벤트` })
      ).toBeInTheDocument();
      expect(
        panel(engine === 'OpenUI' ? 'A2UI' : 'OpenUI').getByText(row.body)
      ).not.toBeVisible();
      fireEvent.click(button);
      expect(panel(engine).getByText(row.body)).not.toBeVisible();
    }
  }
});

it('중단하면 수신량과 부분 화면을 보존하고 재시도 시 이전 상태를 버린다', () => {
  const { unmount } = render(<OpenuiView />);
  advance(5);
  click('중단');
  advance(ticks);
  expect(screen.getByRole('status')).toHaveTextContent('중단');
  expect(panel('OpenUI').getAllByRole('button')).toHaveLength(1);
  expect(panel('A2UI').queryByRole('button')).not.toBeInTheDocument();
  expect(screen.getByRole('progressbar', { name: 'A2UI 수신량' })).toHaveValue(
    5 * CHUNK_BYTES
  );
  click('다시 실행');
  expect(panel('OpenUI').queryByRole('button')).not.toBeInTheDocument();
  advance(ticks);
  for (const engine of engines)
    expect(panel(engine).getAllByRole('button')).toHaveLength(3);
  click('다시 실행');
  advance(3);
  unmount();
  jest.runOnlyPendingTimers();
  expect(jest.getTimerCount()).toBe(0);
});

it('삭제 요청을 담은 예시는 두 쪽에서 거부하고 정상 입력으로 복구한다', () => {
  render(<OpenuiView />);
  expect(screen.getByRole('button', { name: '오류 재현' })).toBeDisabled();
  advance(ticks);
  click('오류 재현');
  expect(screen.getByRole('button', { name: '중단' })).toHaveFocus();
  for (
    let i = 0;
    i < ticks && screen.queryAllByRole('cell', { name: '오류' }).length < 2;
    i += 1
  )
    advance(1);
  expect(screen.getByRole('button', { name: '다시 실행' })).toHaveFocus();
  expect(screen.getByRole('alert')).toHaveTextContent(
    '삭제 요청을 차단했습니다'
  );
  expect(screen.getAllByRole('cell', { name: '오류' })).toHaveLength(2);
  for (const engine of engines)
    expect(panel(engine).queryByRole('button')).not.toBeInTheDocument();
  click('다시 실행');
  advance(ticks);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  for (const engine of engines)
    expect(panel(engine).getAllByRole('button')).toHaveLength(3);
});

it('한글을 나누어 전송해도 문자가 손상되거나 UTF-8 크기가 줄지 않는다', () => {
  const expected = '공지와 글';
  const bytes = new TextEncoder().encode(expected);
  expect(bytes.length).toBeGreaterThan(expected.length);
  for (let i = 0; i <= bytes.length; i += 1) {
    expect(expected.startsWith(readText(bytes, i))).toBe(true);
  }
  expect(readText(bytes, bytes.length)).toBe(expected);
});

it('승인되지 않은 구성 요소, 경로, 글과 순서를 거부한다', () => {
  const [root, first, second] = readText(inputs.A2UI, inputs.A2UI.length).split(
    '\n'
  );
  expect(() => readMessage(root.replace('"Board"', '"Link"'), 0)).toThrow();
  expect(() => readMessage(first.replace('/posts/0', '/private'), 1)).toThrow();
  expect(() =>
    readMessage(first.replace('정기 점검', '<b>점검</b>'), 1)
  ).toThrow();
  expect(() => readMessage(second, 1)).toThrow();
  expect(() => readMessage('{', 0)).toThrow();
});

it('본문을 펼치는 이벤트에서 동작, 발신 위치와 대상을 확인한다', () => {
  const openui = {
    type: 'togglePost',
    params: { id: 1 },
    humanFriendlyMessage: '',
    formState: {},
  };
  const a2ui = {
    name: 'togglePost',
    sourceComponentId: 'root',
    surfaceId: 'board',
    timestamp: '2026-06-10T01:00:00.000Z',
    context: { id: 1 },
  };
  expect(readAction('OpenUI', { ...openui, type: 'open_url' })).toBeUndefined();
  expect(
    readAction('OpenUI', {
      ...openui,
      params: { id: 1, url: 'https://example.com' },
    })
  ).toBeUndefined();
  expect(
    readAction('OpenUI', { ...openui, params: { id: 4 } })
  ).toBeUndefined();
  expect(readAction('A2UI', { ...a2ui, name: 'deletePost' })).toBeUndefined();
  expect(readAction('A2UI', { ...a2ui, surfaceId: 'other' })).toBeUndefined();
  expect(
    readAction('A2UI', { ...a2ui, sourceComponentId: 'other' })
  ).toBeUndefined();
  expect(readAction('A2UI', { ...a2ui, context: { id: 0 } })).toBeUndefined();
});
