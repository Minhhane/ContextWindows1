import { defineConfig } from '@playwright/test';

const port = Number(process.env.PD_E2E_PORT || 4319);

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    channel: 'chrome',
    headless: true,
    viewport: { width: 1366, height: 768 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node apps/server/dist/index.js',
    url: `http://127.0.0.1:${port}/api/health`,
    reuseExistingServer: false,
    timeout: 30_000,
    env: {
      PD_PORT: String(port),
      PD_HOST: '127.0.0.1',
      PD_DATA_DIR: 'data/e2e-temp',
      PD_STATIC_DIR: 'apps/web/dist',
    },
  },
});
