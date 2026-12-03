import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: ["**/home-migration.spec.ts", "**/business-profile.spec.ts", "**/dashboard.spec.ts"],
  outputDir: "/tmp/hexora-home-tabs-results",
  workers: 4,
  use: { ...base.use, baseURL: "http://127.0.0.1:4229/hexora-react/" },
  webServer: {
    command: "npx tsc -b && npx vite build --outDir /tmp/hexora-home-tabs-dist --bypass-lock && npm run preview -- --port 4229 --strictPort --bypass-lock --outDir /tmp/hexora-home-tabs-dist",
    url: "http://127.0.0.1:4229/hexora-react/",
    reuseExistingServer: false,
  },
});
