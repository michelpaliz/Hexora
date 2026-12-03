import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: "**/sending.spec.ts",
  outputDir: "/tmp/hexora-sending-results",
  use: { ...base.use, baseURL: "http://127.0.0.1:4180/hexora-react/" },
  webServer: {
    command: "npm run preview -- --port 4180 --strictPort --bypass-lock",
    url: "http://127.0.0.1:4180/hexora-react/",
    reuseExistingServer: false,
  },
});
