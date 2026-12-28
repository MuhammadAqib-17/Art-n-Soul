import { defineConfig } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 3190);
/* Two test stacks can run side by side: give the second its own E2E_PORT and E2E_API_PORT. */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 3,
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${port}`, channel: process.env.E2E_BROWSER ?? "chrome", trace: "retain-on-failure" },
  webServer: { command: "node --import tsx tests/fake-supabase/start.ts", url: `http://localhost:${port}/robots.txt`, timeout: 240_000, reuseExistingServer: true, stdout: "pipe" },
});
