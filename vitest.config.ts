import { configDefaults, defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { appVersion } from './scripts/appVersion.ts'
import { plantGuides } from './scripts/plantGuidesPlugin.ts'
import { guideChecks } from './scripts/truthPlugin.ts'

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(appVersion()) },
  plugins: [react(), plantGuides(), guideChecks()],
  test: {
    environment: 'jsdom',
    globals: true,
    // Playwright owns e2e/.
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
})
