import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: "**/login.spec.ts",
  outputDir: "/tmp/hexora-login-results",
  use: { ...base.use, baseURL: "http://127.0.0.1:4178/hexora-react/" },
  webServer: {
    command: "npm run preview -- --port 4178 --strictPort",
    url: "http://127.0.0.1:4178/hexora-react/",
    reuseExistingServer: false,
  },
});
