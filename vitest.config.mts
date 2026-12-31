import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
    setupFiles: ['./vitest.setup.ts'],
    include: ['{lib,components,app}/**/*.test.{ts,tsx}', 'supabase/**/*.test.ts'],
  },
  resolve: { alias: { '@': path.resolve(import.meta.dirname, '.') } },
})
