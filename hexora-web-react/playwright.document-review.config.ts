import {defineConfig} from '@playwright/test';
import base from './playwright.config';
export default defineConfig({...base,testMatch:'**/document-review.spec.ts',outputDir:'/tmp/hexora-document-review-results',use:{...base.use,baseURL:'http://127.0.0.1:4213/hexora-react/'},webServer:{command:'npm run build && cp -R dist/ /tmp/hexora-document-review-preview && npm run preview -- --port 4213 --strictPort --bypass-lock --outDir /tmp/hexora-document-review-preview',url:'http://127.0.0.1:4213/hexora-react/',reuseExistingServer:false}});
