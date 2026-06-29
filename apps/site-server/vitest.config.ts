import { defineConfig } from 'vitest/config';

// The current suites (access.test.ts, paths.test.ts) test pure functions and run
// fine under Node. For handler-level tests that touch the Workers runtime
// (caches.default, KV, request scheme), switch to @cloudflare/vitest-pool-workers.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.{test,spec}.ts'],
  },
});
