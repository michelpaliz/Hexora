import {defineConfig} from '@playwright/test';
import base from './playwright.workspace-layout.config';
export default defineConfig({...base,testMatch:['**/document-editing-compact.spec.ts','**/document-review.spec.ts','**/invoice-editor-ux.spec.ts','**/invoice-edit.spec.ts'],outputDir:'/tmp/hexora-document-editing-results'});
