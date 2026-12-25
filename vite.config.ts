import { defineConfig } from 'vite';

// base './' => bản build chạy được ở bất kỳ đường dẫn nào
// (Vercel, Netlify, GitHub Pages /ten-repo/, Cloudflare Pages...)
export default defineConfig({
  base: './',
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1400,
    assetsInlineLimit: 4096,
  },
});
