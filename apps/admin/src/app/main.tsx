import '@styles/globals.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { routes } from './routes';

const root = document.getElementById('root');
if (!root) throw new Error('앱을 표시할 요소가 없습니다.');

const router = createBrowserRouter(routes);
createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
);
