import { defineConfig } from "@playwright/test";
import base from "./playwright.calendar-layout.config";
export default defineConfig({
  ...base,
  testMatch: ["**/calendar-features.spec.ts"],
  outputDir: "/tmp/hexora-calendar-crud-results",
  use: { ...base.use, baseURL: "http://127.0.0.1:4223/hexora-react/" },
  webServer: {
    command: "npx vite preview --host 127.0.0.1 --port 4223 --strictPort --bypass-lock",
    url: "http://127.0.0.1:4223/hexora-react/",
    reuseExistingServer: false,
  },
});
