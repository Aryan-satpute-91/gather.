import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import tailwindcss from '@tailwindcss/vite';

const envDir = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, '');
  return {
    envDir,
    plugins: [tailwindcss()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: { '/api': env.API_PROXY_TARGET || 'http://127.0.0.1:4000' },
    },
  };
});
