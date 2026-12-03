import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: "**/premium-migration.spec.ts",
  outputDir: "/tmp/hexora-premium-migration-results",
  use: { ...base.use, baseURL: "http://127.0.0.1:4216/hexora-react/" },
  webServer: {
    command:
      "npm run build && cp -R dist/ /tmp/hexora-premium-migration-preview && npm run preview -- --port 4216 --strictPort --bypass-lock --outDir /tmp/hexora-premium-migration-preview",
    url: "http://127.0.0.1:4216/hexora-react/",
    reuseExistingServer: false,
  },
});
