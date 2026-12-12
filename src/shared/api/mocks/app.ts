import { createMiddleware } from '@msw/serve/express';
import { POST_REQUEST_MAX_BYTES } from '@shared/config/request-size';
import cors from 'cors';
import express from 'express';

import { demoHandlers } from './handlers';

/** 개발용 mock API의 라우트와 요청 본문 제한을 구성한다. */
export const app = express();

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
app.use(createMiddleware(...demoHandlers));
