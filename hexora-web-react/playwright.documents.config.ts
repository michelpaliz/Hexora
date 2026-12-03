import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
// Test a built app, avoiding editor state loss from development hot reloads.
export default defineConfig({
  ...base,
  testMatch: "**/documents.spec.ts",
  outputDir: "/tmp/hexora-document-editor-results",
  use: { ...base.use, baseURL: "http://127.0.0.1:4176/hexora-react/" },
  webServer: {
    command: "npm run preview -- --port 4176 --strictPort --bypass-lock",
    url: "http://127.0.0.1:4176/hexora-react/",
    reuseExistingServer: false,
  },
});
