import { defineConfig, devices } from '@playwright/test';

const URL = 'http://localhost:4173';

export default defineConfig({
  testDir: 'e2e',
  use: { ...devices['Pixel 7'], baseURL: URL, trace: 'off' },
  // Runs against the production build: `npm run build` first.
  webServer: {
    command: 'npm run preview -- --port 4173 --strictPort',
    url: URL,
  },
});
