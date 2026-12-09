import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  workers: 1,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4517', ...devices['Desktop Chrome'] },
  webServer: { command: 'node server.js', url: 'http://localhost:4517', reuseExistingServer: false },
})
