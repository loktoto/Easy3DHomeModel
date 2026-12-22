import { defineConfig, devices } from '@playwright/test';
const port = Number(process.env.PLAYWRIGHT_PORT || 4173);
// Pin the scheduled-unique scenario ID once, in the main process, so worker
// processes inherit the same value. Computing Date.now() inside the spec
// gave the collector and the worker different test titles (#140).
if (!process.env.E2E_SCENARIO_ID && !process.env.GITHUB_RUN_ID) {
  process.env.E2E_SCENARIO_ID = String(Date.now());
}
const deployedBaseURL = process.env.PLAYWRIGHT_BASE_URL;
const baseURL = deployedBaseURL || `http://127.0.0.1:${port}`;
const python = process.platform === 'win32' ? 'python' : 'python3';
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60000,
  expect: { timeout: 8000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['list'], ['html', {open:'never'}]],
  use: { baseURL, trace:'retain-on-failure', screenshot:'on' },
  projects: [
    {name:'desktop-chromium', use:{...devices['Desktop Chrome'],viewport:{width:1440,height:900}}},
    {name:'mobile-webkit', use:{...devices['iPhone 13'],viewport:{width:390,height:844}}},
    ...(process.env.E2E_INCLUDE_COMPACT === '1' ? [
      {name:'mobile-compact-chromium', use:{...devices['Pixel 5'],viewport:{width:320,height:720}}}
    ] : [])
  ],
  webServer:deployedBaseURL ? undefined : { command:`${python} -m http.server ${port} --bind 127.0.0.1${process.env.TEST_PACKAGED_SITE ? ' --directory dist/site' : ''}`, url:baseURL, reuseExistingServer: !process.env.CI,timeout:30000}
});
