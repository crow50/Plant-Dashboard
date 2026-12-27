import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { appVersion } from './scripts/appVersion.ts'
import { plantGuides } from './scripts/plantGuidesPlugin.ts'
import { guideChecks } from './scripts/truthPlugin.ts'
import { readFileSync } from 'node:fs'

// The headers public/_headers gives every path, so npm run preview (and the e2e test) serves
// what Cloudflare does.
function siteHeaders(): Record<string, string> {
  const headers: Record<string, string> = {}
  let inAll = false
  for (const line of readFileSync('public/_headers', 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue
    if (!/^\s/.test(line)) inAll = line.trim() === '/*'
    else if (inAll) {
      const at = line.indexOf(':')
      headers[line.slice(0, at).trim()] = line.slice(at + 1).trim()
    }
  }
  return headers
}

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(appVersion()) },
  preview: { headers: siteHeaders() },
  plugins: [
    react(),
    plantGuides(), guideChecks(),
    VitePWA({
      // The owner applies an update, so a half-filled form is never lost (issue #47).
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Plant Dashboard',
        short_name: 'Plants',
        description: 'Keep track of everything you grow and care for.',
        display: 'standalone',
        start_url: '/',
        theme_color: '#2d4a0f',
        background_color: '#1a2e08',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Deep links open offline. scripts/check-sw.mjs fails the build without it.
        navigateFallback: 'index.html',
        globPatterns: ['**/*.{js,css,html,woff2,svg,png,ico}'],
        // The Drive test page is its own page with its own headers (issue #83): never the app shell, never cached.
        globIgnores: ['spike/**'],
        // The sync sign-in (issue #84) is a page navigation to the Worker, and so is Google's return to it: the service worker
        // must let both through to the network, or the app shell answers and the sign-in never starts. scripts/check-sw.mjs
        // fails the build without these. /sync/callback is not here: it is a page of the app.
        navigateFallbackDenylist: [/^\/spike\//, /^\/authorize/, /^\/auth\//, /^\/oauth\//, /^\/api\//],
        // Bundled Plant Guide data must be precached, not silently skipped as over 2 MiB.
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
})
