import { app } from './app';

const port = Number(process.env.APP_API_PORT || 9090);
const host = process.env.APP_API_HOST || '127.0.0.1';

app.listen(port, host, () =>
  console.log(`Mock server is running on port: ${port}`)
);
