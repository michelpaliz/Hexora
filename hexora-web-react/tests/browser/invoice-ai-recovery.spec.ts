import {test, expect, type Page} from '@playwright/test';
import {answerConfirmation} from './confirmation-test';
const endpoint='**/api/invoices/lines/ai-chat';
const proposal={reply:'Review the repair',draftLines:[{draftId:'line-1',description:'Garden repair',quantity:2,unitPrice:35,taxRate:21,unit:null,unitLabel:null,sourceText:null,needsPrice:false}],invoiceNote:null};
async function open(page:Page, locale='en') {
  const writes:string[]=[];
  await page.addInitScript(()=>{
    sessionStorage.setItem('hexora.react.session',JSON.stringify({accessToken:'fixture',refreshToken:'fixture'}));
    sessionStorage.setItem('hexora.react.business.u1','g1');
  });
  await page.route('**/api/**',async route=>{
    const path=new URL(route.request().url()).pathname;
    if(route.request().method()!=='GET') writes.push(path);
    const data=path==='/api/auth/profile'?{_id:'u1',userName:'tester'}:
      path==='/api/users/me/preferences'?{locale,themeMode:locale==='es'?'dark':'light',navigationDisplayMode:'iconsOnly'}:
      path==='/api/groups/user/tester'?[{_id:'g1',name:'Business'}]:
      path.endsWith('/permissions')?{groupId:'g1',currentUserRole:'owner',permissions:{canViewAllData:true,canManageBilling:true}}:
      path==='/api/clients'?[{_id:'c1',groupId:'g1',name:'Client',isActive:true}]:
      path==='/api/clients/c1'?{_id:'c1',groupId:'g1',name:'Client',isActive:true}:[];
    await route.fulfill({json:data});
  });
  await page.goto('./createInvoice');
  const editor=page.locator('.document-editor');
  await editor.getByLabel(locale==='es'?'Cliente':'Client',{exact:true}).selectOption('c1');
  for(let i=0;i<2;i++) await editor.getByRole('button',{name:locale==='es'?'Continuar':'Continue',exact:true}).click();
  const summary=page.locator('.mobile-step-summary');
  if(await summary.isVisible() && await summary.getAttribute('aria-expanded')==='false') await summary.click();
  await editor.getByRole('button',{name:locale==='es'?'Chat IA':'AI Chat',exact:true}).first().click();
  if(await summary.isVisible() && await summary.getAttribute('aria-expanded')==='true') await summary.click();
  const input=editor.locator('.invoice-ai-composer textarea');
  const send=editor.locator('.invoice-ai-send');
  return {editor,input,send,writes};
}
function field(body:string,name:string){return body.match(new RegExp(`name="${name}"\\r\\n\\r\\n([^]*?)\\r\\n--`))?.[1] || '';}

test('AI follow-up sends the backend text history contract and applies only after review',async({page})=>{
 const {editor,input,send,writes}=await open(page);let calls=0;
 await page.route(endpoint,async route=>{
  const body=route.request().postData()!;const history=JSON.parse(field(body,'history'));calls++;
  expect(field(body,'groupId')).toBe('g1');expect(field(body,'clientId')).toBe('c1');
  if(calls===2) expect(history).toEqual([{role:'user',text:'Repair the garden'},{role:'assistant',text:proposal.reply}]);
  await route.fulfill({json:proposal});
 });
 await input.fill('Repair the garden');await send.click();
 await expect(editor.locator('.invoice-ai-proposal')).toBeVisible();
 await input.fill('Keep this price');await send.click();
 await expect(editor.locator('.invoice-ai-workspace')).toHaveAttribute('data-state','successful');
 expect(calls).toBe(2);expect(writes).toEqual([]);
 await editor.getByRole('button',{name:'Apply and edit',exact:true}).click();
 await expect(page.locator('dialog.confirmation-dialog')).toHaveCount(0);
 await expect(editor.getByLabel('Description 1',{exact:true})).toHaveValue('Garden repair');
 await expect(editor.getByRole('button',{name:'Continue',exact:true})).toBeEnabled();
 expect(writes).toEqual([]);
});

for(const attachment of [{name:'work.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 fixture')},{name:'work.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0AAAAABJRU5ErkJggg==','base64')}]) {
 test(`connection failure retains text and ${attachment.name}, retries once and preserves manual entry`,async({page})=>{
  const {editor,input,send}=await open(page);let calls=0;let release!:()=>void;const hold=new Promise<void>(resolve=>{release=resolve;});
  await page.route(endpoint,async route=>{calls++;expect(route.request().postData()).toContain(`filename="${attachment.name}"`);if(calls===1)return route.abort('failed');await hold;await route.fulfill({json:proposal});});
  await input.fill('Preserve this instruction');await editor.locator('input[type="file"]').setInputFiles(attachment);await send.click();
  await expect(editor.getByRole('alert')).toHaveCount(1);await expect(editor.getByRole('alert')).toContainText('Could not connect');
  await expect(input).toHaveValue('Preserve this instruction');await expect(editor.getByText(attachment.name,{exact:true})).toBeVisible();
  await editor.getByRole('button',{name:'Create lines manually',exact:true}).click();
  await editor.getByLabel('Description 1',{exact:true}).fill('Manual repair');
  await editor.getByLabel('Unit price 1',{exact:true}).fill('25');
  await expect(editor.getByRole('button',{name:'Continue',exact:true})).toBeEnabled();
  const summary=page.locator('.mobile-step-summary');if(await summary.isVisible())await summary.click();
  await editor.getByRole('button',{name:'AI Chat',exact:true}).first().click();if(await summary.isVisible())await summary.click();
  await expect(input).toHaveValue('Preserve this instruction');
  await editor.getByRole('button',{name:'Retry',exact:true}).click();
  await expect(editor.locator('.invoice-ai-workspace')).toHaveAttribute('data-state','retrying');await expect(send).toBeDisabled();
  await input.press('Enter');expect(calls).toBe(2);release();
  await expect(editor.locator('.invoice-ai-proposal')).toBeVisible();await expect(editor.getByRole('alert')).toHaveCount(0);
 });
}

test('incomplete instructions are a clarification, invalid responses and provider errors stay distinct',async({page})=>{
 const {editor,input,send}=await open(page);let calls=0;
 await page.route(endpoint,route=>{calls++;return calls===1?route.fulfill({json:{reply:'Which service and price?',draftLines:[],invoiceNote:null}}):calls===2?route.fulfill({json:{...proposal,draftLines:[{...proposal.draftLines[0],unitPrice:null}]}}):route.fulfill({status:502,json:{message:'PRIVATE PROVIDER DETAIL'}});});
 await input.fill('Make an invoice');await send.click();await expect(editor.getByText('Which service and price?',{exact:true})).toBeVisible();
 await expect(editor.getByRole('alert')).toHaveCount(0);await expect(editor.locator('.invoice-ai-proposal, .invoice-ai-empty-proposal')).toHaveCount(0);
 await expect(editor.getByRole('button',{name:'Continue',exact:true})).toBeDisabled();
 await input.fill('Repair work');await send.click();await expect(editor.getByRole('alert')).toContainText('failed validation');
 await editor.getByRole('button',{name:'Retry',exact:true}).click();await expect(editor.getByRole('alert')).toContainText('AI service');
 await expect(editor).not.toContainText('PRIVATE PROVIDER DETAIL');await expect(input).toHaveValue('Repair work');
});

test('generation timeout releases the composer for retry',async({page})=>{
 const {editor,input,send}=await open(page);await page.clock.install();
 await page.route(endpoint,()=>new Promise(()=>{}));
 await input.fill('Slow request');await send.click();await expect(send).toBeDisabled();
 await page.clock.fastForward(91_000);
 await expect(editor.getByRole('alert')).toContainText('took too long');await expect(send).toBeEnabled();await expect(input).toHaveValue('Slow request');
});

test('textarea fits 320, 360, 390, 430, tablet and desktop widths with viewport resizing',async({page},info)=>{
 const {editor,input,send}=await open(page,'es');
 for(const width of [320,360,390,430,768,1440]) {
  await page.setViewportSize({width,height:900});await input.fill('Texto largo para revisar sin perder el cursor.\n'.repeat(35));await input.focus();
  await expect.poll(()=>input.evaluate(el=>el.clientHeight)).toBeGreaterThan(50);
  expect(await input.evaluate(el=>el.scrollHeight>el.clientHeight)).toBe(true);
  expect(await input.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const textarea=await input.boundingBox(),hint=await editor.locator('.invoice-ai-attachment-hint').boundingBox();
  expect(hint!.y+hint!.height).toBeLessThanOrEqual(textarea!.y+1);
  expect(textarea!.height).toBeLessThanOrEqual(181);
  // Reduced viewport approximates the browser space left by an on-screen keyboard.
  await page.setViewportSize({width,height:420});await input.focus();await input.press('End');await input.pressSequentially(' fin');
  await send.scrollIntoViewIfNeeded();await expect(send).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.setViewportSize({width,height:900});await input.fill('Mensaje corto');await expect.poll(()=>input.evaluate(el=>el.clientHeight)).toBeLessThan(100);
  if(width===390 || width===1440)await page.screenshot({path:info.outputPath(`composer-${width}.png`)});
 }
});

test('mobile proposal has localized units, nonwrapping amounts and applies without an empty replacement prompt',async({page},info)=>{
 const {editor,input,send,writes}=await open(page,'es');
 await page.route(endpoint,route=>route.fulfill({json:{...proposal,draftLines:[{...proposal.draftLines[0],description:'Mantenimiento',conceptItems:['Mantenimiento'],quantity:1,unitPrice:300}]}}));
 await input.fill('Mantenimiento por 300 euros');await send.click();
 const card=editor.locator('.invoice-ai-proposal');await expect(card).toBeVisible();
 await expect(card.locator('.invoice-proposal-table')).toContainText('Unidad');
 await expect(card.locator('.invoice-proposal-table td:first-child p')).toHaveCount(0);
 for(const width of [320,360,375,390,414,430]) {
  await page.setViewportSize({width,height:800});
  await card.scrollIntoViewIfNeeded();
  expect(await editor.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  expect(await card.locator('.review-financial b,.review-financial strong,.invoice-proposal-breakdown dd').evaluateAll(nodes=>nodes.every(el=>{const r=document.createRange();r.selectNodeContents(el);return r.getClientRects().length===1 && el.scrollWidth<=el.clientWidth+1;}))).toBe(true);
  const tax=card.locator('.invoice-proposal-breakdown dd').first();
  const total=card.locator('.review-financial > span:last-child strong');
  expect(Math.abs((await tax.boundingBox())!.x+(await tax.boundingBox())!.width-(await total.boundingBox())!.x-(await total.boundingBox())!.width)).toBeLessThan(2);
  if(width===320 || width===390) await page.screenshot({path:info.outputPath(`proposal-${width}.png`)});
 }
 await editor.getByRole('button',{name:'Aplicar y continuar',exact:true}).click();
 await expect(page.getByRole('dialog',{name:'Guardar borrador',exact:true})).toBeVisible();
 expect(writes).toEqual([]);
 await answerConfirmation(page,'dismiss');
 await expect(editor.locator('.document-footer .review-save-state')).toHaveText('Borrador sin guardar');
});

test('AI replacing existing concepts keeps confirmation and cancellation retains original lines',async({page})=>{
 const {editor,input,send}=await open(page);
 const nav=editor.locator('.mobile-step-summary');if(await nav.isVisible())await nav.click();
 await editor.getByRole('button',{name:'Manual',exact:true}).click();if(await nav.isVisible())await nav.click();
 await editor.getByLabel('Description 1',{exact:true}).fill('Original concept');
 const summary=editor.locator('.mobile-step-summary');if(await summary.isVisible())await summary.click();
 await editor.getByRole('button',{name:'AI Chat',exact:true}).first().click();if(await summary.isVisible())await summary.click();
 await page.route(endpoint,route=>route.fulfill({json:proposal}));
 await input.fill('Replace with garden work');await send.click();
 await editor.getByRole('button',{name:'Apply and edit',exact:true}).click();
 await expect(page.locator('dialog.confirmation-dialog')).toBeVisible();
 await answerConfirmation(page,'dismiss');
 if(await summary.isVisible())await summary.click();
 await editor.getByRole('button',{name:'Manual',exact:true}).click();if(await summary.isVisible())await summary.click();
 await editor.getByRole('button',{name:'Edit 1',exact:true}).click();
 await expect(editor.getByLabel('Description 1',{exact:true})).toHaveValue('Original concept');
});
