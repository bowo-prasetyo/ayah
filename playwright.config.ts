import { defineConfig, devices } from '@playwright/test'

const root = 'http://localhost:4173/'
const nested = 'http://localhost:4174/ayah/'

// Tests open relative addresses ("./#/1"), because "/" would leave the nested path.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // Service workers hide requests from the tests. Only offline.spec.ts, which is about them, allows them.
  use: { serviceWorkers: 'block' },
  webServer: {
    command: 'npm run build && node tests/e2e/server.ts',
    url: root,
    // A server that is already running could be serving an old build.
    reuseExistingServer: false,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], baseURL: root } },
    { name: 'phone', use: { ...devices['Pixel 7'], baseURL: root } },
    { name: 'nested', use: { ...devices['Desktop Chrome'], baseURL: nested } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'], baseURL: root } },
    // WebKit is the engine of Safari, but not Safari itself.
    { name: 'webkit', use: { ...devices['Desktop Safari'], baseURL: root } },
    { name: 'webkit-phone', use: { ...devices['iPhone 15'], baseURL: root } },
  ],
})
