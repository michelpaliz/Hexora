import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({ ...base, testMatch: "**/recurrences.spec.ts", outputDir: "/tmp/hexora-recurrence-layout-results", use: { ...base.use, baseURL: "http://127.0.0.1:4213/hexora-react/" }, webServer: { command: "npm run build && npm run preview -- --port 4213 --strictPort --bypass-lock", url: "http://127.0.0.1:4213/hexora-react/", reuseExistingServer: false } });
