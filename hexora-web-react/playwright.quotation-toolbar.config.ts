import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: "**/quotation-toolbar.spec.ts",
  outputDir: "/tmp/hexora-quotation-toolbar-results",
  use: { ...base.use, baseURL: "http://127.0.0.1:4215/hexora-react/" },
  webServer: {
    command:
      "npm run build && cp -R dist/ /tmp/hexora-quotation-toolbar-preview && npm run preview -- --port 4215 --strictPort --bypass-lock --outDir /tmp/hexora-quotation-toolbar-preview",
    url: "http://127.0.0.1:4215/hexora-react/",
    reuseExistingServer: false,
  },
});
