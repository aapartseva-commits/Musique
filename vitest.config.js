import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  envDir: false,
  envPrefix: 'MUSIQUE_TEST_',
  plugins: [react()],
  test: {
    include: ['tests/**/*.test.{js,jsx}'],
    exclude: ['tests/smoke/**', '**/node_modules/**'],
  },
})
