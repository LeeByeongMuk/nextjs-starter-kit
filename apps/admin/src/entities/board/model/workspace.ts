import {
  BoardLayoutSchema,
  defaultBoard,
  PublishedBoardSchema,
} from '@frontend-kit/core/board';
import { z } from 'zod';

const version = z.string().min(1).max(80);
const limit = 10;

/** 첫 항목이 현재 게시본이다. 초안 변경은 공개 번호를 올리지 않는다. */
export const BoardWorkspaceSchema = z.strictObject({
  version,
  draft: BoardLayoutSchema,
  versions: z
    .array(PublishedBoardSchema)
    .min(1)
    .max(limit)
    .refine(rows =>
      rows.every((row, index) => row.revision === rows[0].revision - index)
    ),
});

export const BoardChangeSchema = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('save'),
    version,
    layout: BoardLayoutSchema,
  }),
  z.strictObject({
    action: z.literal('publish'),
    version,
    layout: BoardLayoutSchema,
  }),
  z.strictObject({
    action: z.literal('restore'),
    version,
    revision: z.int().nonnegative(),
  }),
]);

export type BoardWorkspace = z.infer<typeof BoardWorkspaceSchema>;
export type BoardChange = z.infer<typeof BoardChangeSchema>;

export class BoardConflict extends Error {}

/** 여러 탭의 첫 로컬 조회에는 같은 초기 버전이 필요하다. */
export function initialWorkspace(version = 'initial'): BoardWorkspace {
  return { version, draft: defaultBoard.layout, versions: [defaultBoard] };
}

/** 갱신 여부를 검사하고 복원한 내용은 명시적으로 게시할 때까지 초안으로만 둔다. */
export function applyBoardChange(
  current: BoardWorkspace,
  change: BoardChange,
  nextVersion: string
): BoardWorkspace {
  if (change.version !== current.version) throw new BoardConflict();
  const { versions } = current;
  const draft =
    change.action === 'restore'
      ? versions.find(item => item.revision === change.revision)?.layout
      : change.layout;
  if (!draft) throw new BoardConflict();
  const published =
    change.action === 'publish'
      ? [
          { revision: versions[0].revision + 1, layout: draft },
          ...versions,
        ].slice(0, limit)
      : versions;
  return BoardWorkspaceSchema.parse({
    version: nextVersion,
    draft,
    versions: published,
  });
}
