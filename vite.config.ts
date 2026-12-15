import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { plantGuides } from './scripts/plantGuidesPlugin.ts'

export default defineConfig({
  plugins: [
    react(),
    plantGuides(),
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
        // Bundled Plant Guide data must be precached, not silently skipped as over 2 MiB.
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
})
