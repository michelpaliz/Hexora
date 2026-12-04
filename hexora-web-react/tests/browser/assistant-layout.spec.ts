import { answerConfirmation } from './confirmation-test';
import { test, expect, type Page } from "@playwright/test";
async function setup(page: Page, es=false) {
 const calls: any[]=[];
 await page.addInitScript(()=>{sessionStorage.setItem("hexora.react.session",JSON.stringify({accessToken:"fixture",refreshToken:"fixture"}));sessionStorage.setItem("hexora.react.business.u1","g1");});
 await page.route("**/api/**",async route=>{
  const path=new URL(route.request().url()).pathname; let data: unknown={};
  if(path==="/api/auth/profile") data={_id:"u1",userName:"tester"};
  else if(path==="/api/users/me/preferences") data={locale:es?"es":"en",themeMode:es?"dark":"light",navigationDisplayMode:"iconsOnly"};
  else if(path==="/api/groups/user/tester") data=[{_id:"g1",name:"Mantenimiento Michel SL",features:{premiumAiChat:true}}];
  else if(path.endsWith("/permissions")) data={groupId:"g1",currentUserRole:"owner",permissions:{canViewAllData:true,canManageBilling:true}};
  else if(path==="/api/insights/chat/auto") {calls.push(route.request().postDataJSON()); data={message:"## Business report\n\n**Verified fixture**\n\n- First item\n- Second item"};}
  await route.fulfill({json:data});
 });
 await page.goto("./aiChat"); return calls;
}
test("welcome, mode retention and confirmed new session",async({page})=>{
 const calls=await setup(page);
 await expect(page.getByRole("heading",{name:"How can I help you?"})).toBeVisible();
 await page.getByRole("button",{name:"Session information: Temporary session"}).click();
 await expect(page.locator("#assistant-session-info")).toContainText("not saved to Hexora history");
 await page.getByRole("button",{name:/Analyze my business/}).click();
 const input=page.getByLabel("Type your question…");
 await expect(input).toHaveValue("How much have I invoiced this month?");
 expect(calls).toHaveLength(0);
 await page.screenshot({path:test.info().outputPath("welcome.png")});
 await input.press("Enter");
 await expect(page.getByRole("heading",{name:"Business report"})).toBeVisible();
 await expect(page.getByRole("heading",{name:"How can I help you?"})).toHaveCount(0);
 await expect(page.locator(".assistant-message ul li")).toHaveCount(2);
 await page.getByLabel("Change mode").selectOption("guided");
 await expect(page.getByRole("button",{name:"Explore options",exact:true})).toBeVisible();
 await page.getByLabel("Change mode").selectOption("openQuestions");
 await expect(page.getByRole("heading",{name:"Business report"})).toBeVisible();
 await page.screenshot({path:test.info().outputPath("conversation.png")});
 const feedbackDecision1 = answerConfirmation(page, 'dismiss');
 await page.getByRole("button",{name:"New conversation",exact:true}).click();
 await feedbackDecision1;
  await expect(page.getByRole("heading",{name:"Business report"})).toBeVisible();
 const feedbackDecision2 = answerConfirmation(page, 'accept');
 await page.getByRole("button",{name:"New conversation",exact:true}).click();
 await feedbackDecision2;
  await expect(page.getByRole("heading",{name:"How can I help you?"})).toBeVisible();
 await input.fill("Another question");await input.press("Enter");
 await expect(page.getByRole("heading",{name:"Business report"})).toBeVisible();
 expect(calls[1].history).toEqual([]);expect(calls[1].conversationId).not.toBe(calls[0].conversationId);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test("Spanish dark composer grows and supports multiline without sending",async({page})=>{
 const calls=await setup(page,true);
 await expect(page.getByRole("heading",{name:"¿En qué puedo ayudarte?"})).toBeVisible();
 const input=page.locator(".hexora-chat-composer textarea");const height=(await input.boundingBox())!.height;
 await input.fill("Primera pregunta");await input.press("Shift+Enter");await input.press("Shift+Enter");await input.press("Shift+Enter");await input.press("a");
 expect((await input.boundingBox())!.height).toBeGreaterThan(height);expect(calls).toHaveLength(0);
 await expect(page.getByRole("button",{name:/micrófono|voz|historial/i})).toHaveCount(0);
 await page.screenshot({path:test.info().outputPath("spanish-dark.png")});
});
test("pending request switches to conversation and blocks duplicate sends",async({page})=>{
 await setup(page);let calls=0;let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve;});
 await page.route("**/api/insights/chat/auto",async route=>{calls++;await gate;await route.fulfill({json:{message:"Completed"}});});
 const input=page.getByLabel("Type your question…");await input.fill("Check business");await input.press("Enter");
 await expect(page.locator(".assistant-workspace")).toHaveAttribute("data-active","true");
 await expect(page.locator(".assistant-message[data-own]")).toContainText("Check business");
 await expect(page.getByRole("button",{name:"Send",exact:true})).toBeDisabled();
 await expect(page.getByLabel("Change mode")).toBeDisabled();
 expect(calls).toBe(1);release();await expect(page.getByText("Completed",{exact:true})).toBeVisible();
});


test("guided options appear once and preserve raw history and action IDs", async ({page}) => {
 await setup(page, true);
 const original = "Puedo ayudarte con estas áreas.\n\n1) Ingresos\n2) Gastos";
 let calls = 0;
 await page.route("**/api/insights/chat/auto", async route => {
  const body = route.request().postDataJSON();
  calls++;
  if (calls === 2) {
   expect(body.message).toBe("__menu__:income");
   expect(body.history.at(-1).content).toBe(original);
   return route.fulfill({json:{message:"Selecciona un período."}});
  }
  return route.fulfill({json:{message:original,menu:{title:"Áreas",options:[{label:"Ingresos",action:"__menu__:income"},{label:"Gastos",action:"__menu__:expenses"}]}}});
 });
 await page.getByLabel("Cambiar modo").selectOption("guided");
 await page.getByRole("button", {name:"Explorar opciones",exact:true}).click();
 const prose = page.locator(".assistant-message .assistant-prose").last();
 await expect(prose).toHaveText("Puedo ayudarte con estas áreas.");
 await expect(page.getByRole("button",{name:"Ingresos ›",exact:true})).toHaveCount(1);
 await page.getByRole("button",{name:"Ingresos ›",exact:true}).click();
 await expect(page.getByText("Selecciona un período.", {exact:true})).toBeVisible();
 expect(calls).toBe(2);
});

test('composer uses the available workspace in welcome and conversation states', async ({page}) => {
 await setup(page);
 for (const height of [740, 1000]) {
  await page.setViewportSize({width:1440,height});
  const conversation = page.locator('.assistant-conversation');
  await expect.poll(() => conversation.evaluate(el => {
   const composer=el.querySelector('.assistant-compose-area')!;
   return Math.abs(composer.getBoundingClientRect().bottom - (el.getBoundingClientRect().bottom - parseFloat(getComputedStyle(el).paddingBottom)));
  })).toBeLessThan(2);
 }
 await page.getByLabel('Type your question…').fill('Review the business');
 await page.getByLabel('Type your question…').press('Enter');
 await expect(page.getByRole('heading',{name:'Business report'})).toBeVisible();
 expect(await page.locator('.workspace-content').evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThanOrEqual(1);
});
