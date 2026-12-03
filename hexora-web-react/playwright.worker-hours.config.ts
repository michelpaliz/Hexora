import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: ["**/worker-hours.spec.ts", "**/worker-migration.spec.ts"],
  outputDir: "/tmp/hexora-worker-hours-results",
  use: { ...base.use, baseURL: "http://127.0.0.1:4203/hexora-react/" },
  webServer: {
    command:
      "npm run build && cp -R dist/ /tmp/hexora-worker-hours-preview && npm run preview -- --port 4203 --strictPort --bypass-lock --outDir /tmp/hexora-worker-hours-preview",
    url: "http://127.0.0.1:4203/hexora-react/",
    reuseExistingServer: false,
  },
});
