import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60000,
  expect: { timeout: 8000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['list'], ['html', {open:'never'}]],
  use: { baseURL:'http://127.0.0.1:4173', trace:'retain-on-failure', screenshot:'on' },
  projects: [
    {name:'desktop-chromium', use:{...devices['Desktop Chrome'],viewport:{width:1440,height:900}}},
    {name:'mobile-webkit', use:{...devices['iPhone 13'],viewport:{width:390,height:844}}}
  ],
  webServer:{ command:process.env.TEST_PACKAGED_SITE ? 'python3 -m http.server 4173 --bind 127.0.0.1 --directory dist/site' : 'python3 -m http.server 4173 --bind 127.0.0.1', url:'http://127.0.0.1:4173', reuseExistingServer: !process.env.CI,timeout:30000}
});
