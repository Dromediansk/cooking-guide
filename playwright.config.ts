import { defineConfig, devices } from "@playwright/test";

const PORT = 3210;
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 4,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    ...devices["Pixel 7"],
    baseURL: `http://localhost:${PORT}`,
    locale: "sk-SK",
    timezoneId: "Europe/Bratislava",
    trace: "retain-on-failure",
  },
  // Offline režim existuje len v produkčnom zostavení, preto sa testuje to isté, čo sa nasadí.
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/prihlasenie`,
    env: { SITE_URL: `http://localhost:${PORT}` },
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
