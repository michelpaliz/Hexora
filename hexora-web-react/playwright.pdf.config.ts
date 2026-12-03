import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({ ...base, testMatch: "**/document-detail.spec.ts", outputDir: "/tmp/hexora-pdf-tests", use: { ...base.use, baseURL: "http://127.0.0.1:4288/hexora-react/" }, webServer: { command: "npm run preview -- --port 4288 --strictPort --bypass-lock", url: "http://127.0.0.1:4288/hexora-react/", reuseExistingServer: false } });
