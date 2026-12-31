import { defineConfig } from 'vite';

// The rough play tests, built apart from the game so that they never go out with it.
export default defineConfig({ base: './', publicDir: false, build: { target: 'es2022', outDir: 'dist-trials', chunkSizeWarningLimit: 2000, rollupOptions: { input: 'trials.html' } } });
