import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { include: ['tests/{unit,data-validation}/**/*.test.ts'] },
})
