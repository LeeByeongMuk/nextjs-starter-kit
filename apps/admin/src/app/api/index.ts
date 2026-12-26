import type { IncomingMessage, ServerResponse } from 'node:http';
import { URLSearchParams } from 'node:url';

import { BoardFeedSchema } from '@frontend-kit/core/board';
import { NoticeIdSchema } from '@frontend-kit/core/notices';

import { createBoardApi } from './board';
import { createCollections } from './collections';
import { ApiError, readJson } from './http';
import { createSessions } from './session';

function parameters(query?: string) {
  const params = new URLSearchParams(query);
  const values = Object.fromEntries(params);
  if (Object.keys(values).length !== params.size)
    throw new ApiError(400, 'invalid');
  return values;
}

/** 로컬 개발과 미리보기가 공유하는 동일 출처 관리자 API */
export async function createAdminApi(
  password: string,
  viewerPassword?: string
) {
  const sessions = await createSessions(password, viewerPassword);
  const collections = createCollections();
  const board = createBoardApi();

  function readNotice(method?: string, id?: string, query?: string) {
    if (method !== 'GET') throw new ApiError(405, 'method');
    if (id === undefined) return collections.notices.list(parameters(query));
    if (!NoticeIdSchema.safeParse(id).success)
      throw new ApiError(404, 'missing');
    if (query) throw new ApiError(400, 'invalid');
    return collections.notices.get(id);
  }

  function readBoard(method?: string, query?: string) {
    if (method !== 'GET') throw new ApiError(405, 'method');
    if (query) throw new ApiError(400, 'invalid');
    return BoardFeedSchema.parse({
      ...board.published,
      notices: collections.notices.list({}),
    });
  }

  async function route(req: IncomingMessage, res: ServerResponse) {
    const session = sessions(req, res);
    const { method, url = '' } = req;
    const [path, query] = url.split(/\?(.*)/s);
    if (path === '/api/session') {
      if (query) throw new ApiError(400, 'invalid');
      return session.handle();
    }

    if (path === '/api/board') return readBoard(method, query);
    if (path === '/api/board/editor')
      return board.edit(req, session.requireAdmin, query);

    const notices = /^\/api\/notices(?:\/(.*))?$/.exec(path);
    if (notices) return readNotice(method, notices[1], query);

    session.requireLogin();
    const match = /^\/api\/(members|posts)(?:\/([a-zA-Z0-9_-]+))?$/.exec(path);
    if (!match) throw new ApiError(404, 'missing');
    const [, name, id] = match;
    const collection =
      name === 'members' ? collections.members : collections.posts;
    if (method === 'GET' && !id) return collection.list(parameters(query));
    if (query) throw new ApiError(400, 'invalid');
    if (method === 'GET' && id) return collection.get(id);

    const deleting = method === 'DELETE' && id && name === 'posts';
    const saving = id ? method === 'PUT' : method === 'POST';
    if (!deleting && !saving) {
      throw new ApiError(405, 'method');
    }
    const body = await readJson(req);
    // 본문을 수신하는 동안 다른 탭이 로그아웃했거나 세션이 만료될 수 있다.
    session.requireLogin();
    return deleting
      ? collections.posts.remove(id, body)
      : collection.save(body, id);
  }

  return function adminApi(
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void
  ) {
    if (!/^\/api(?:\/|\?|$)/.test(req.url ?? '')) return next();
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    void route(req, res)
      .then(result => res.end(JSON.stringify(result)))
      .catch(error => {
        if (res.destroyed || res.writableEnded) return;
        req.resume();
        const failure =
          error instanceof ApiError ? error : new ApiError(500, 'internal');
        res.statusCode = failure.status;
        res.end(JSON.stringify({ code: failure.code }));
      });
  };
}
