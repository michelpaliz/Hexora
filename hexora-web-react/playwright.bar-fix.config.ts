import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: ["**/bar-position.spec.ts", "**/bottom-bar.spec.ts"],
  outputDir: "/tmp/hexora-bar-fix-results",
  use: { ...base.use, baseURL: "http://127.0.0.1:4182/hexora-react/" },
  webServer: {
    command: "npm run preview -- --port 4182 --strictPort --bypass-lock",
    url: "http://127.0.0.1:4182/hexora-react/",
    reuseExistingServer: false,
  },
});
