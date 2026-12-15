import { configDefaults, defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { plantGuides } from './scripts/plantGuidesPlugin.ts'

export default defineConfig({
  plugins: [react(), plantGuides()],
  test: {
    environment: 'jsdom',
    globals: true,
    // Playwright owns e2e/.
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
})
