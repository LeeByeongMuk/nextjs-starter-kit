import { app } from './app';

const port = process.env.APP_API_PORT || 9090;
app.listen(port, () => console.log(`Mock server is running on port: ${port}`));
