import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: "**/proposals.spec.ts",
  outputDir: "/tmp/hexora-proposals-results",
  use: { ...base.use, baseURL: "http://127.0.0.1:4209/hexora-react/" },
  webServer: {
    command:
      "npm run build && cp -R dist/ /tmp/hexora-proposals-preview && npm run preview -- --port 4209 --strictPort --bypass-lock --outDir /tmp/hexora-proposals-preview",
    url: "http://127.0.0.1:4209/hexora-react/",
    reuseExistingServer: false,
  },
});
