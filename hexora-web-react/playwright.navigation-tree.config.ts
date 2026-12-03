import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: ["**/navigation-tree.spec.ts", "**/main-menu.spec.ts", "**/sidebar-parity.spec.ts", "**/workspace-tabs.spec.ts"],
  outputDir: "/tmp/hexora-navigation-tree-audit",
  use: {
    ...base.use,
    baseURL: "http://127.0.0.1:4199/hexora-react/",
    timezoneId: "Europe/Madrid",
  },
  webServer: {
    command: "npm run build && cp -R dist/ /tmp/hexora-navigation-preview && npm run preview -- --port 4199 --strictPort --bypass-lock --outDir /tmp/hexora-navigation-preview",
    url: "http://127.0.0.1:4199/hexora-react/",
    reuseExistingServer: false,
  },
});
