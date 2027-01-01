import { defineConfig, devices } from '@playwright/test';
import { TEST_APP_PORT } from './e2e/ports';

const PORT = 4179;

/** The browser tests run on the normal build, and for the component page on the test app: `npm run e2e` makes both first. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    trace: 'retain-on-failure',
  },
  webServer: [
    [PORT, 'dist'],
    [TEST_APP_PORT, 'dist-test'],
  ].map(([port, folder]) => ({
    // Two builds of one project at the same time: Vite asks for `--bypass-lock`.
    command: `npx vite preview --outDir ${folder} --port ${port} --strictPort --bypass-lock`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
  })),
});
