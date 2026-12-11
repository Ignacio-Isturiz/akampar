import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    unstubGlobals: true,
    coverage: {
      provider: 'v8',
      // La cobertura se exige sobre la lógica; las pantallas se verifican aparte.
      include: ['src/lib/**/*.ts', 'src/hooks/**/*.ts'],
      exclude: ['src/**/*.test.{ts,tsx}'],
      reporter: ['text', ['lcov', { projectRoot: '..' }]],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
})
