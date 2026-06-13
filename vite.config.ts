import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the build can be opened from any sub-path / static host.
  base: './',
  server: {
    open: true,
  },
});
