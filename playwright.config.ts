import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  use: { baseURL: 'http://localhost:4321', trace: 'retain-on-failure' },
  webServer: [
    { command: 'node tests/serve.mjs dist 4321', port: 4321, reuseExistingServer: true },
    {
      command: 'node tests/serve.mjs dist-projects 4322',
      port: 4322,
      reuseExistingServer: true,
    },
  ],
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 820 } },
    },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    ...(process.env['CI'] ? [{ name: 'iphone', use: { ...devices['iPhone 14'] } }] : []),
  ],
});
