import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: "**/expense-create.spec.ts",
  outputDir: "/tmp/hexora-expense-create-results",
  use: { ...base.use, baseURL: "http://127.0.0.1:4186/hexora-react/" },
  webServer: {
    command: "npm run preview -- --port 4186 --strictPort --bypass-lock",
    url: "http://127.0.0.1:4186/hexora-react/",
    reuseExistingServer: false,
  },
});
