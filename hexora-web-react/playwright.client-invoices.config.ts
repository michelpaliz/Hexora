import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: "**/client-invoices.spec.ts",
  outputDir: "/tmp/hexora-client-invoices-results",
  use: { ...base.use, baseURL: "http://127.0.0.1:4218/hexora-react/" },
  webServer: {
    command:
      "npm run build && cp -R dist/ /tmp/hexora-client-invoices-preview && npm run preview -- --port 4218 --strictPort --bypass-lock --outDir /tmp/hexora-client-invoices-preview",
    url: "http://127.0.0.1:4218/hexora-react/",
    reuseExistingServer: false,
  },
});
