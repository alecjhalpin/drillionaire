import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `vite build` makes dist/ for the iPhone app. `vite build --mode single` makes one HTML file to share as a web demo.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'single' ? [viteSingleFile()] : [],
  build: { target: 'safari16', outDir: mode === 'single' ? 'dist-web' : 'dist', minify: mode !== 'single', assetsInlineLimit: mode === 'single' ? 1e8 : 4096 },
}));
