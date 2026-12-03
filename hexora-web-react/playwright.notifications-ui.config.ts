import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({ ...base, testMatch: "**/notifications.spec.ts", outputDir: "/tmp/hexora-notifications-ui-results", use: { ...base.use, baseURL: "http://127.0.0.1:4189/hexora-react/" }, webServer: { command: "npm run preview -- --port 4189 --strictPort --bypass-lock", url: "http://127.0.0.1:4189/hexora-react/", reuseExistingServer: false } });
