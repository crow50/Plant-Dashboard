// Review screenshots, not tests: `npm run screenshots` writes a fixed set of pages to
// screenshots/<label>/{phone,desktop}/ so a person or a Gemini review can look at them.
// Everything that moves is pinned (see docs/screenshots.md). It is separate from
// playwright.config.ts, so `npm run e2e` and CI never run it.
import { defineConfig } from '@playwright/test';

const URL = 'http://localhost:4174';

export default defineConfig({
  testDir: 'e2e/screenshots',
  testMatch: '*.shots.ts',
  globalSetup: './e2e/screenshots/global-setup.ts',
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: URL,
    trace: 'off',
    locale: 'en-US',
    timezoneId: 'America/New_York',
    colorScheme: 'light',
    reducedMotion: 'reduce',
    // No service worker: no cache or update banner can change what a run sees.
    serviceWorkers: 'block',
  },
  projects: [
    {
      name: 'phone',
      use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    },
    {
      name: 'desktop',
      use: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
    },
  ],
  // The production build, as `npm run e2e` uses; `npm run screenshots` builds it first.
  webServer: { command: 'npm run preview -- --port 4174 --strictPort', url: URL },
});
