import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: ["**/telegram-migration.spec.ts"],
  outputDir: "/tmp/hexora-telegram-layout-audit",
  use: {
    ...base.use,
    baseURL: "http://127.0.0.1:4200/hexora-react/",
    timezoneId: "Europe/Madrid",
  },
  webServer: {
    command: "npm run build && cp -R dist/ /tmp/hexora-telegram-preview && npm run preview -- --port 4200 --strictPort --bypass-lock --outDir /tmp/hexora-telegram-preview",
    url: "http://127.0.0.1:4200/hexora-react/",
    reuseExistingServer: false,
  },
});
