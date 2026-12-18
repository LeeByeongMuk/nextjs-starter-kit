import { createMiddleware } from '@msw/serve/express';
import { POST_REQUEST_MAX_BYTES } from '@shared/config/request-size';
import cors from 'cors';
import express from 'express';
import type { AnyHandler } from 'msw';

import { createDemoHandlers, mockHandlers } from './handlers';

const jsonError: express.ErrorRequestHandler = (error, _req, res, _next) => {
  const status = error.status === 413 ? 413 : error.status === 400 ? 400 : 500;
  res.status(status).json({ ok: false });
};

function createApp(handlers: AnyHandler[]) {
  const app = express();
  app.use(
    cors({
      origin: /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
      optionsSuccessStatus: 200,
      credentials: true,
    })
  );
  const postJson = express.json({ limit: POST_REQUEST_MAX_BYTES });
  app.post('/api/posts', postJson);
  app.put('/api/posts/:id', postJson);
  app.use(express.json());
  app.use(createMiddleware(...handlers));
  app.use((_req, res) => res.status(404).json({ ok: false }));
  app.use(jsonError);
  return app;
}

/** 독립 mock 서버는 변경 요청에 고정 응답을 반환한다. */
export const app = createApp(mockHandlers);

/** 데모 실행마다 예제 글에서 시작하고 게시글 변경은 해당 앱의 메모리에만 남긴다. */
export const createDemoApp = () => createApp(createDemoHandlers());
