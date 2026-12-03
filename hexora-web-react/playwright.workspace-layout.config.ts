import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: ["**/invoice-editor-ux.spec.ts", "**/assistant-layout.spec.ts", "**/business-chat.spec.ts", "**/table-workspaces.spec.ts", "**/expense-create.spec.ts", "**/proposals.spec.ts", "**/calendar-features.spec.ts", "**/notifications.spec.ts", "**/emails.spec.ts", "**/map.spec.ts", "**/recurrences.spec.ts", "**/document-review.spec.ts", "**/documents.spec.ts", "**/sending.spec.ts", "**/client-invoices.spec.ts"],
  workers: 4,
  outputDir: "/tmp/hexora-workspace-layout-results",
  use: { ...base.use, baseURL: "http://127.0.0.1:4231/hexora-react/" },
  webServer: {
    command: "npx tsc -b && npx vite build --outDir /tmp/hexora-workspace-layout-dist --bypass-lock && npm run preview -- --port 4231 --strictPort --bypass-lock --outDir /tmp/hexora-workspace-layout-dist",
    url: "http://127.0.0.1:4231/hexora-react/",
    reuseExistingServer: false,
  },
});
