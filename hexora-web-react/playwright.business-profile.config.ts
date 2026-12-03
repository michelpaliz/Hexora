import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: ["**/business-profile.spec.ts"],
  outputDir: "/tmp/hexora-business-profile-production",
  use: { ...base.use, baseURL: "http://127.0.0.1:4217/hexora-react/" },
  webServer: {
    command: "npm run build && npm run preview -- --port 4217 --strictPort --bypass-lock",
    url: "http://127.0.0.1:4217/hexora-react/",
    reuseExistingServer: false,
  },
});
