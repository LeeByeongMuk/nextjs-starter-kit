import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

import manifest from './package.json' with { type: 'json' };

export default defineConfig({
  define: { __ADMIN_PACKAGE_NAME__: JSON.stringify(manifest.name) },
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  build: { outDir: 'build' },
});
