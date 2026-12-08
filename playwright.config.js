import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  reporter: [['list'], ['json', { outputFile: '/tmp/yas-acres-auto-course-proof/browser-results.json' }]],
  use: { baseURL: 'http://127.0.0.1:4173/yas-acres-scramble-scorecard/', browserName: 'chromium', headless: true },
  webServer: { command: 'npm run preview -- --port 4173 --strictPort', url: 'http://127.0.0.1:4173/yas-acres-scramble-scorecard/', reuseExistingServer: false },
});
