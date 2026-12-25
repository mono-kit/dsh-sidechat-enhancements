import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      // The real module is browser-provided by the shell; Node tests get a stub.
      '@deepseek-ai/dsh-client-ui-primitives/client': resolve(import.meta.dirname, 'tests/stubs/primitives-client.ts'),
    },
  },
  test: {
    include: ['tests/**/*.spec.ts', 'tests/**/*.spec.tsx'],
  },
})
