import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.MC_PW_PORT || 4173);
const baseURL = 'http://127.0.0.1:' + port;

export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  retries: 0,
  workers: 1,
  fullyParallel: false,
  reporter: [['list']],
  use: { baseURL, trace: 'retain-on-failure' },
  webServer: { command: 'npm run build && ../node_modules/.bin/vite preview --host 127.0.0.1 --strictPort --port ' + port, url: baseURL, reuseExistingServer: !process.env.MC_PW_PORT, timeout: 120_000 },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'mobile', use: { ...devices['Pixel 5'] } },
  ],
});
