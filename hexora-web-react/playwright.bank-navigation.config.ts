import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: ["**/bank-navigation.spec.ts", "**/bank.spec.ts"],
  outputDir: "/tmp/hexora-bank-navigation-results",
  use: { ...base.use, baseURL: "http://127.0.0.1:4219/hexora-react/" },
  webServer: {
    command:
      "npx tsc -b && npx vite build --bypass-lock --outDir /tmp/hexora-bank-navigation-preview && npm run preview -- --port 4219 --strictPort --bypass-lock --outDir /tmp/hexora-bank-navigation-preview",
    url: "http://127.0.0.1:4219/hexora-react/",
    reuseExistingServer: false,
  },
});
