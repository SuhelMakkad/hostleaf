import { defineConfig } from 'vitest/config';

// anchor.ts and api/mock.ts are pure DOM/localStorage logic, so jsdom suffices.
// Geometry (getBoundingClientRect/getClientRects) is stubbed per-test — jsdom
// has no layout engine.
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['src/**/*.{test,spec}.ts'],
  },
});
