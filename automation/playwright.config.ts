import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: "*.spec.ts",
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 60000,
  outputDir: "./artifacts/test-results",
  reporter: "list",
  use: { browserName: "chromium", headless: true, video: "off", trace: "off" },
});
