import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base, testMatch: "**/telegram-migration.spec.ts", outputDir: "/tmp/hexora-telegram-results",
  use: { ...base.use, baseURL: "http://127.0.0.1:4179/hexora-react/" },
  webServer: { command: "npm run preview -- --port 4179 --strictPort --bypass-lock", url: "http://127.0.0.1:4179/hexora-react/", reuseExistingServer: false },
});
