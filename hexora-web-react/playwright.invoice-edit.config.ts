import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: ["**/invoice-edit.spec.ts", "**/invoice-editor-ux.spec.ts"],
  outputDir: "/tmp/hexora-invoice-edit-results",
  use: { ...base.use, baseURL: "http://127.0.0.1:4211/hexora-react/" },
  webServer: {
    command:
      "npm run build && cp -R dist/ /tmp/hexora-invoice-edit-preview && npm run preview -- --port 4211 --strictPort --bypass-lock --outDir /tmp/hexora-invoice-edit-preview",
    url: "http://127.0.0.1:4211/hexora-react/",
    reuseExistingServer: false,
  },
});
