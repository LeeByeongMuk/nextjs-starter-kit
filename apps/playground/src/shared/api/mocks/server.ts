import { createMiddleware } from '@msw/serve/express';
import { handlers } from '@shared/api/mocks/handlers';
import { POST_REQUEST_MAX_BYTES } from '@shared/config/request-size';
import cors from 'cors';
import express from 'express';

const app = express();
const port = Number(process.env.APP_API_PORT || 9090);
const host = process.env.APP_API_HOST || '127.0.0.1';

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
app.listen(port, host, () =>
  console.log(`Mock server is running on port: ${port}`)
);
