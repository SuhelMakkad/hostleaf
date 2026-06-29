import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: 'jsdom',
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgres://localhost:5432/test',
      APP_URL: 'http://localhost:3000',
      GCS_BUCKET: 'test-bucket',
      NEXT_PUBLIC_APP_ENV: 'local',
      NEXT_PUBLIC_SITE_HOST: 'localhost:8080',
    },
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.d.ts'],
    },
  },
});
