import { defaultBoard } from '@frontend-kit/core/board';

import {
  applyBoardChange,
  BoardChangeSchema,
  BoardConflict,
  BoardWorkspaceSchema,
  initialWorkspace,
} from './workspace';

const layout = { ...defaultBoard.layout, title: '안내' };

test('임시 저장하고 같은 탭에서 게시해도 공개 번호는 게시한 횟수만 센다', () => {
  const before = initialWorkspace();
  const change = { action: 'save', version: before.version, layout } as const;
  const next = applyBoardChange(before, change, 'saved');
  expect(before.draft).toEqual(defaultBoard.layout);
  expect(next.draft).toEqual(layout);
  expect(next.versions).toEqual(before.versions);
  expect(() => applyBoardChange(next, change, 'stale')).toThrow(BoardConflict);
  const published = applyBoardChange(
    next,
    { action: 'publish', version: next.version, layout },
    'published'
  );
  expect(published.versions).toEqual([{ revision: 1, layout }, defaultBoard]);
  const restored = applyBoardChange(
    published,
    { action: 'restore', version: published.version, revision: 0 },
    'restored'
  );
  expect(restored.draft).toEqual(defaultBoard.layout);
  expect(restored.versions).toEqual(published.versions);
});

test('최신 게시본 열 개를 보관하고 삭제된 버전 복원과 손상된 기록을 거부한다', () => {
  let current = initialWorkspace();
  for (let index = 1; index <= 12; index++) {
    current = applyBoardChange(
      current,
      { action: 'publish', version: current.version, layout },
      String(index)
    );
  }
  expect(current.versions.map(item => item.revision)).toEqual([
    12, 11, 10, 9, 8, 7, 6, 5, 4, 3,
  ]);
  expect(() =>
    applyBoardChange(
      current,
      { action: 'restore', version: current.version, revision: 2 },
      'old'
    )
  ).toThrow(BoardConflict);
  for (const versions of [
    [],
    [defaultBoard, defaultBoard],
    [current.versions[0], defaultBoard],
  ]) {
    expect(
      BoardWorkspaceSchema.safeParse({ ...current, versions }).success
    ).toBe(false);
  }
});

test('복원 요청으로 구성 자체를 바꾸거나 미등록 요소를 게시할 수 없다', () => {
  const action = { action: 'restore', revision: 0, version: 'initial' };
  expect(BoardChangeSchema.safeParse({ ...action, layout }).success).toBe(
    false
  );
  expect(
    BoardChangeSchema.safeParse({
      action: 'publish',
      version: 'a',
      layout: {
        title: '광고',
        blocks: [{ id: 'ad', kind: 'script' }],
      },
    }).success
  ).toBe(false);
});
