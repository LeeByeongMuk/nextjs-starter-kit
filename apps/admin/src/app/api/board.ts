import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

import {
  applyBoardChange,
  BoardChangeSchema,
  BoardConflict,
  initialWorkspace,
} from '@entities/board';

import { ApiError, readJson } from './http';

/** API 서버마다 새 버전을 발급해 재시작 전에 연 탭의 저장을 막는다. */
export function createBoardApi() {
  let workspace = initialWorkspace(randomUUID());

  async function edit(
    req: IncomingMessage,
    requireAdmin: () => void,
    query?: string
  ) {
    requireAdmin();
    if (query) throw new ApiError(400, 'invalid');
    if (req.method === 'GET') return workspace;
    if (req.method !== 'PUT') throw new ApiError(405, 'method');
    const body = await readJson(req);
    requireAdmin();
    const parsed = BoardChangeSchema.safeParse(body);
    if (!parsed.success) throw new ApiError(400, 'invalid');
    try {
      workspace = applyBoardChange(workspace, parsed.data, randomUUID());
    } catch (error) {
      if (error instanceof BoardConflict) throw new ApiError(409, 'conflict');
      throw error;
    }
    return workspace;
  }

  return {
    edit,
    get published() {
      return workspace.versions[0];
    },
  };
}
