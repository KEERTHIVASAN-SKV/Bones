import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // Like the apps and the coordinator: the kernel and the coordinator core are imported from source.
    alias: {
      '@bones/kernel': path.resolve(import.meta.dirname, '../kernel/src/index.ts'),
      '@bones/coordinator': path.resolve(import.meta.dirname, '../coordinator/src/index.ts'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
