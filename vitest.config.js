import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    coverage: {
      include: ['api/**/*.js', 'shared/**/*.js', 'server/app.js'],
      thresholds: { lines: 90, statements: 90, functions: 90, branches: 80 },
    },
  },
})
