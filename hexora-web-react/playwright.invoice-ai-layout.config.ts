import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: "**/documents.spec.ts",
  outputDir: "/tmp/hexora-invoice-ai-layout-results",
  use: { ...base.use, baseURL: "http://127.0.0.1:4217/hexora-react/" },
  webServer: {
    command:
      "npm run build && cp -R dist/ /tmp/hexora-invoice-ai-layout-preview && npm run preview -- --port 4217 --strictPort --bypass-lock --outDir /tmp/hexora-invoice-ai-layout-preview",
    url: "http://127.0.0.1:4217/hexora-react/",
    reuseExistingServer: false,
  },
});
