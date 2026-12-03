import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({ ...base, testMatch: "**/bank-actions.spec.ts", outputDir: "/tmp/hexora-bank-link-results", use: { ...base.use, baseURL: "http://127.0.0.1:4187/hexora-react/" }, webServer: { command: "npm run preview -- --port 4187 --strictPort --bypass-lock", url: "http://127.0.0.1:4187/hexora-react/", reuseExistingServer: false } });
