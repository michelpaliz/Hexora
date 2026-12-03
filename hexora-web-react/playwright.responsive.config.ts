import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  workers: 4,
  outputDir: "/tmp/hexora-responsive-audit",
  reporter: [["list"], ["json", { outputFile: "/tmp/hexora-responsive-audit.json" }]],
  use: { ...base.use, baseURL: "http://127.0.0.1:4293/hexora-react/" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "tablet", use: { ...devices["iPad Mini"], defaultBrowserType: "chromium", viewport: { width: 768, height: 1024 } } },
    { name: "mobile", use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" } },
  ],
  webServer: { command: "npm run build && cp -R dist/ /tmp/hexora-responsive-dist && npm run preview -- --port 4293 --strictPort --bypass-lock --outDir /tmp/hexora-responsive-dist", url: "http://127.0.0.1:4293/hexora-react/", reuseExistingServer: false },
});
