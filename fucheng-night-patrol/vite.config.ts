import { defineConfig } from 'vite';

// Keep the live game bundle and its save flow independent of the two demos.
export default defineConfig(({mode})=>({
  base: './',
  build: {
    target: 'es2019',
    assetsInlineLimit: 0,
    ...(mode==='studio'?{
      emptyOutDir:false,
      copyPublicDir:false,
      rollupOptions:{input:['studio.html','combat.html']}
    }:{})
  }
}));
