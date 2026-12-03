import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: ["**/calendar-features.spec.ts", "**/workspace.spec.ts"],
  outputDir: "/tmp/hexora-calendar-layout-audit",
  use: {
    ...base.use,
    baseURL: "http://127.0.0.1:4198/hexora-react/",
    timezoneId: "Europe/Madrid",
  },
  webServer: {
    command: "npm run dev -- --port 4198 --strictPort --bypass-lock",
    url: "http://127.0.0.1:4198/hexora-react/",
    reuseExistingServer: false,
  },
});
