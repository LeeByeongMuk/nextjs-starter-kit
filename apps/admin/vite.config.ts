import { resolve } from 'node:path';

import react from '@vitejs/plugin-react';
import { defineConfig, runnerImport, type ViteDevServer } from 'vite';

import manifest from './package.json' with { type: 'json' };

async function attachApi(server: Pick<ViteDevServer, 'middlewares'>) {
  const { module } = await runnerImport<typeof import('./src/app/api')>(
    resolve(import.meta.dirname, 'src/app/api/index.ts'),
    { resolve: { tsconfigPaths: true } }
  );
  server.middlewares.use(
    await module.createAdminApi(
      process.env.ADMIN_PASSWORD ?? '',
      process.env.ADMIN_VIEWER_PASSWORD
    )
  );
}

export default defineConfig(({ mode }) => {
  const api = mode === 'api';
  return {
    define: {
      __ADMIN_PACKAGE_NAME__: JSON.stringify(manifest.name),
      __ADMIN_API__: api,
    },
    plugins: [
      react(),
      api && {
        name: 'admin-api',
        apply: 'serve',
        configResolved(config) {
          if (
            [config.server.host, config.preview.host].some(
              host => host !== '127.0.0.1'
            )
          ) {
            throw new Error(
              '관리자 API 예제는 127.0.0.1에서만 실행할 수 있습니다.'
            );
          }
        },
        configureServer: attachApi,
        configurePreviewServer: attachApi,
      },
    ],
    resolve: { tsconfigPaths: true, dedupe: ['react', 'react-dom'] },
    build: {
      outDir: api ? 'out/api' : 'build',
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'editor-text',
                entriesAware: true,
                test: /node_modules[\\/](@tiptap[\\/]|prosemirror-|linkifyjs[\\/])/,
              },
              {
                name: 'editor-drag',
                entriesAware: true,
                test: /node_modules[\\/](@dnd-kit[\\/]|@preact[\\/]signals-core[\\/])/,
              },
            ],
          },
        },
      },
    },
    server: api ? { host: '127.0.0.1', cors: false } : {},
    preview: api ? { host: '127.0.0.1', cors: false } : {},
  };
});
