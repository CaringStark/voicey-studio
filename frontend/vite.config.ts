import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  clearScreen: false,
  optimizeDeps: {
    exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'],
  },
  worker: {
    format: 'es',
  },
  server: {
    port: 5173,
    strictPort: true,
    watch: {
      ignored: ['**/src-tauri/**'],
    },
    proxy:
      mode !== 'desktop'
        ? {
            '/api': {
              target: 'http://127.0.0.1:8787',
              changeOrigin: true,
            },
          }
        : undefined,
  },
  envPrefix: ['VITE_', 'TAURI_ENV_*'],
}));
