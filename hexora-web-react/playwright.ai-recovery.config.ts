import {defineConfig} from '@playwright/test';
import base from './playwright.workspace-layout.config';
export default defineConfig({...base,testMatch:['**/invoice-ai-recovery.spec.ts','**/assistant-layout.spec.ts','**/business-chat-workspace.spec.ts'],outputDir:'/tmp/hexora-ai-recovery-results'});
