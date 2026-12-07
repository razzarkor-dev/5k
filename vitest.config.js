import { defineConfig } from 'vitest/config';

// Logic-only tests: no React/PWA plugins needed.
export default defineConfig({
  test: { environment: 'node', include: ['src/**/*.test.js'] },
});
