import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  plugins: [svelte()],
  server: { port: 5173, strictPort: true },
  // o motor (Three.js) vai num pacote separado de ~1 MB, carregado depois da página (50 kB)
  build: { chunkSizeWarningLimit: 1200 },
});
