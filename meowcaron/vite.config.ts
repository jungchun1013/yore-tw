import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2019',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      input: { game: resolve(__dirname, 'index.html'), studio: resolve(__dirname, 'studio.html') },
      output: {
        manualChunks: { phaser: ['phaser'] },
      },
    },
  },
});
