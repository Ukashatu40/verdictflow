import { defineConfig } from '@playwright/test';

// The built console in a real browser. The server is played by e2e/server.ts, so nothing else has to run.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 20_000,
  expect: { timeout: 7_000 },
  use: { baseURL: 'http://localhost:4173', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 900 } } },
    { name: 'phone', use: { viewport: { width: 375, height: 812 }, colorScheme: 'dark' } },
  ],
  webServer: {
    command: 'npm run build -- --mode browser-test && npm run preview -- --port 4173 --strictPort',
    env: { VITE_API_URL: 'http://api.test' },
    url: 'http://localhost:4173',
    reuseExistingServer: false,
  },
});
