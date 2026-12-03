import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({ ...base, testMatch: "**/chrome-theme.spec.ts", outputDir: "/tmp/hexora-chrome-theme-results",
  use: { ...base.use, baseURL: "http://127.0.0.1:4181/hexora-react/" },
  webServer: { command: "npm run preview -- --port 4181 --strictPort --bypass-lock", url: "http://127.0.0.1:4181/hexora-react/", reuseExistingServer: false },
});
