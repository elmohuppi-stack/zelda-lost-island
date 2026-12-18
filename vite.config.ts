import { defineConfig } from 'vite';

// Relative base path so the build works on GitHub Pages sub-paths and static hosts.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    sourcemap: true,
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
});
