import { defineConfig } from 'vite';

// Relative base so the build works at any path, including j-guyy.github.io/primordial/.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
