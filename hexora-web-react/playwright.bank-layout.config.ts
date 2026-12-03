import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({ ...base,
  testMatch: "**/bank.spec.ts",
  outputDir: "/tmp/hexora-bank-layout-current",
  use: {...base.use, baseURL: "http://127.0.0.1:4197/hexora-react/"},
  webServer: {command:"npm run dev -- --port 4197 --strictPort --bypass-lock", url:"http://127.0.0.1:4197/hexora-react/", reuseExistingServer:false}
});
