import { defineConfig } from "@playwright/test";
import base from "./playwright.notifications-ui.config";
export default defineConfig({ ...base,
  use: {...base.use, baseURL:"http://127.0.0.1:4227/hexora-react/"},
  webServer: {command:"npm run preview -- --port 4227 --strictPort --bypass-lock",url:"http://127.0.0.1:4227/hexora-react/",reuseExistingServer:false},
});
