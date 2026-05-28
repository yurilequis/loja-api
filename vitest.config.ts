import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.ts'],
      exclude: ['src/server.ts'],
      thresholds: { lines: 70, functions: 70 },
    },
    sequence: { concurrent: false },
    testTimeout: 20000,
    // Passa flags ao processo Node.js filho do Vitest
    pool: 'forks',
    poolOptions: {
      forks: {
        execArgv: ['--experimental-wasm-modules'],
        singleFork: true,
      },
    },
  },
})
