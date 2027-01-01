import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  use: {
    baseURL: "http://127.0.0.1:4297",
    viewport: { width: 360, height: 800 },
  },
  webServer: {
    command: "node tests/fixture.ts",
    url: "http://127.0.0.1:4297/api/v1/health/ready",
    timeout: 60000,
  },
});
