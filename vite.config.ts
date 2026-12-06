import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// API (novel-platform, Laravel Rust) chạy ở 127.0.0.1:8000. Khi dev, Vite proxy
// cùng origin để cookie phiên đăng nhập + CSRF hoạt động như production.
const API = process.env.NOVEL_PLATFORM_URL ?? 'http://127.0.0.1:8000';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    proxy: {
      '/api': { target: API, changeOrigin: false },
      '/auth/google': { target: API, changeOrigin: false },
    },
  },
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          query: ['@tanstack/react-query'],
        },
      },
    },
  },
});
