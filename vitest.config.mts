import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

// Two projects, because the two kinds of test need opposite things.
//
// `unit` runs in parallel and touches nothing shared. `db` (files named *.db.test.ts) runs against
// the local Supabase stack, and each file skips itself when that stack is not reachable. Those
// files share one database: the checkout journey creates and sells a listing while the search test
// is paging through listings, so run in parallel they make each other flaky. They run one file at
// a time.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'happy-dom',
    // Node 25+ ships a global localStorage that shadows happy-dom's and throws
    // without --localstorage-file; turn it off in test workers (works on Node 22+).
    execArgv: ['--no-experimental-webstorage'],
    setupFiles: ['./vitest.setup.mts'],
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.{test,spec}.{ts,tsx}'],
          exclude: ['src/**/*.db.test.ts', 'node_modules/**'],
        },
      },
      {
        extends: true,
        test: {
          name: 'db',
          include: ['src/**/*.db.test.ts'],
          fileParallelism: false,
          // These walk whole journeys through a real database, which other local work (an
          // end-to-end run, a second suite) may be using at the same time.
          testTimeout: 30_000,
          hookTimeout: 30_000,
        },
      },
    ],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
