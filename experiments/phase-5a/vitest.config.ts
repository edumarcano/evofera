import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, '../../src'),
    },
  },
  test: {
    environment: 'node',
    include: ['experiments/phase-5a/tests/**/*.test.ts'],
  },
});
