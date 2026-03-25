import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
/** Layihə kökü (admin/ qovluğunun bir üstü) — .env-də PORT ilə eyni backend portu */
const projectRoot = path.resolve(__dirname, '..');

export default defineConfig(({ mode }) => {
  const rootEnv = loadEnv(mode, projectRoot, '');
  const adminEnv = loadEnv(mode, __dirname, '');
  const port = rootEnv.PORT || '3000';
  const target =
    adminEnv.VITE_PROXY_TARGET ||
    rootEnv.VITE_PROXY_TARGET ||
    `http://127.0.0.1:${port}`;

  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target,
          changeOrigin: true
        }
      }
    }
  };
});
