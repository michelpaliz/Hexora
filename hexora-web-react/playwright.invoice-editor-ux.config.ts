import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: ["**/invoice-editor-ux.spec.ts", "**/documents.spec.ts"],
  outputDir: "/tmp/hexora-invoice-ux-audit",
  use: {
    ...base.use,
    baseURL: "http://127.0.0.1:4201/hexora-react/",
    timezoneId: "Europe/Madrid",
  },
  webServer: {
    command: "npm run build && cp -R dist/ /tmp/hexora-invoice-ux-preview && npm run preview -- --port 4201 --strictPort --bypass-lock --outDir /tmp/hexora-invoice-ux-preview",
    url: "http://127.0.0.1:4201/hexora-react/",
    reuseExistingServer: false,
  },
});
