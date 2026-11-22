import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './', // 相对路径，保证 WebView 里 fetch 静态资源不出错
  build: { outDir: 'dist' },
});
