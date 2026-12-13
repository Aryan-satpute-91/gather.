import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import customNotFound from './notFoundPlugin.js';

const envDir = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, '');
  return {
    envDir,
    plugins: [tailwindcss(), customNotFound()],
    server: {
      port: 5173,
      strictPort: true,
      fs: {
        deny: [
          '.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml',
          '**/.git/**', '**/.venv/**', '**/api/data/**', 'AUDIT.md',
          '*.{sqlite,sqlite3,db,sql,bak,bundle,log}', '*.{sqlite,sqlite3,db}-*',
        ],
      },
      proxy: { '/api': env.API_PROXY_TARGET || 'http://127.0.0.1:4000' },
    },
  };
});
