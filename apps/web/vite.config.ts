import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

const REPOSITORY_ROOT = resolve(import.meta.dirname, '../..');

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, REPOSITORY_ROOT, 'API_PORT');
  // The browser calls /api on its own origin, so no cross-origin access has to be allowed.
  const proxy = { '/api': `http://localhost:${env.API_PORT ?? '3000'}` };

  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': resolve(import.meta.dirname, 'src') } },
    server: { port: 5173, strictPort: true, proxy },
    preview: { port: 4173, strictPort: true, proxy },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            // Changes rarely, so browsers can keep it between releases of the app.
            groups: [
              { name: 'react', test: /node_modules[\\/](react|react-dom|react-router)[\\/]/ },
            ],
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
      setupFiles: ['src/test/setup.ts'],
    },
  };
});
