import { fileURLToPath } from 'node:url'
import { configDefaults, defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { appVersion } from './scripts/appVersion.ts'
import { plantGuides } from './scripts/plantGuidesPlugin.ts'
import { guideChecks } from './scripts/truthPlugin.ts'

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(appVersion()) },
  plugins: [react(), plantGuides(), guideChecks()],
  resolve: {
    alias: {
      'virtual:pwa-register': fileURLToPath(new URL('./src/test/pwa-register-stub.ts', import.meta.url)),
      'cloudflare:workers': fileURLToPath(new URL('./src/test/cloudflare-workers-stub.ts', import.meta.url)),
    },
  },
  test: {
    // Processed by Vite, so that its `cloudflare:workers` import meets the stand-in above.
    server: { deps: { inline: ['@cloudflare/workers-oauth-provider'] } },
    environment: 'jsdom',
    globals: true,
    // Playwright owns e2e/.
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
})
