import { defineConfig } from 'vite';
// `--mode single` puts all the code in one script, for the one-file version
export default defineConfig(({ mode }) => ({
  base: './', server: { port: 5173, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500, ...(mode === 'single' ? { outDir: 'release/build', emptyOutDir: true, rolldownOptions: { output: { codeSplitting: false } } } : {}) },
}));
