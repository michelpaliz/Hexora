import { answerConfirmation } from './confirmation-test';
import {test, expect, type Page} from '@playwright/test';
async function setup(page: Page, role = 'owner', premium = true, locale = 'en') {
  const requests: {path:string; body: Record<string,unknown>}[] = [];
  await page.addInitScript(() => {
    sessionStorage.setItem('hexora.react.session',JSON.stringify({accessToken:'fixture',refreshToken:'fixture'}));
    sessionStorage.setItem('hexora.react.business.u1','g1');
  });
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const body = route.request().postDataJSON() as Record<string,unknown> | null;
    if (path.includes('/insights/')) requests.push({path,body:body ?? {}});
    let data: unknown;
    if (path === '/api/auth/profile') data={id:'u1',userName:'tester'};
    else if(path === '/api/users/me/preferences') data={locale,themeMode:locale === 'es' ? 'dark' : 'light',navigationDisplayMode:'iconsOnly'};
    else if(path === '/api/groups/user/tester') data=[{id:'g1',name:'Business',features:{premiumAiChat:premium}}];
    else if(path.endsWith('/permissions')) data={groupId:'g1',currentUserRole:role,permissions:{canViewAllData:true,canManageBilling:role==='owner'}};
    else if(path.endsWith('/client-locations')) data={clients:[{clientId:'c1',clientName:'Garden',serviceLocation:{latitude:38.8,longitude:0.1,label:'Denia'}}]};
    else if(path === '/api/groups/g1') data={id:'g1',userIds:['u1']};
    else if(path === '/api/users/u1') data={id:'u1',userName:'tester'};
    else if(path === '/api/clients') data=[{id:'c1',groupId:'g1',name:'Garden',isActive:true}];
    else if(path === '/api/services') data={items:[{id:'s1',groupId:'g1',name:'Cleaning',isActive:true}],total:1,hasMore:false,limit:100,skip:0};
    else if(path === '/api/agenda/work') data={items:[],total:0,hasMore:false};
    else if(path.endsWith('/events/preview')) data={message:'Please review the proposed visit.',eventAssistant:{status:'preview',canCreate:true,requestHistory:[...(body?.requestHistory as string[] ?? []),String(body?.message)],proposedClientIds:['c1'],preview:{title:'Garden visit',clientName:'Garden',startDate:'2026-12-04T09:00:00Z',endDate:'2026-12-04T10:00:00Z',eventPayload:{groupId:'g1',title:'Garden visit',startDate:'2026-12-04T09:00:00Z',endDate:'2026-12-04T10:00:00Z'}}}};
    else if(path.endsWith('/events/confirm')) data={message:'Saved',eventAssistant:{status:'created'}};
    else return route.fulfill({status:404,json:{}});
    return route.fulfill({json:data});
  });
  await page.goto('./map');
  return requests;
}
test('map planning retains a conversation and saves only after confirmation',async ({page}) => {
  const requests=await setup(page);
  await page.locator('.map-location').filter({hasText:'Garden'}).click();
  await page.getByRole('button',{name:'Plan with AI',exact:true}).click();
  // Use the shared composer so the test is independent of translated placeholder copy.
  const composer=page.locator('.hexora-chat-composer textarea');
  await composer.fill('Plan a visit here');
  await composer.press('Enter');
  await expect(page.getByRole('heading',{name:'Garden visit'})).toBeVisible();
  expect(requests[0].body.message).toContain('Selected map client: Garden (ID: c1)');
  expect(requests.filter(r=>r.path.endsWith('/confirm'))).toHaveLength(0);
  await composer.fill('Add a reminder');
  await page.getByRole('button',{name:'Prepare proposal',exact:true}).click();
  await expect(page.getByRole('log')).toContainText('Add a reminder');
  expect(requests[1].body.requestHistory).toHaveLength(1);
  await composer.fill('Keep this draft');
  await page.getByRole('button',{name:'Map',exact:true}).filter({has:page.locator('svg')}).first().click();
  await page.getByRole('button',{name:'Plan with AI',exact:true}).click();
  await expect(composer).toHaveValue('Keep this draft');
  await expect(page.getByRole('log')).toContainText('Plan a visit here');
  const feedbackDecision1 = answerConfirmation(page, 'dismiss');
  await page.getByRole('button',{name:'Confirm and save',exact:true}).click();
  await feedbackDecision1;
  expect(requests.filter(r=>r.path.endsWith('/confirm'))).toHaveLength(0);
  const feedbackDecision2 = answerConfirmation(page, 'accept');
  await page.getByRole('button',{name:'Confirm and save',exact:true}).click();
  await feedbackDecision2;
  await expect(page.getByText('Changes saved',{exact:true})).toBeVisible();
  expect(requests.filter(r=>r.path.endsWith('/confirm'))).toHaveLength(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test('failed planning keeps the draft and allows retry',async ({page})=>{
  await setup(page);
  await page.route('**/api/insights/chat/events/preview',route=>route.fulfill({status:500,json:{message:'Failure'}}));
  await page.getByRole('button',{name:'Plan with AI',exact:true}).click();
  const composer=page.locator('.hexora-chat-composer textarea');
  await composer.fill('Preserve my request');
  await page.getByRole('button',{name:'Prepare proposal',exact:true}).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(composer).toHaveValue('Preserve my request');
  await expect(page.getByRole('button',{name:'Prepare proposal',exact:true})).toBeEnabled();
});
for(const [role,premium] of [['member',true],['supervisor',true],['owner',false]] as const) test(`map planning respects role and premium: ${role}/${premium}`,async ({page})=>{
  await setup(page,role,premium);
  await expect(page.locator('.map-location')).toBeVisible();
  await expect(page.getByRole('button',{name:'Plan with AI',exact:true})).toHaveCount(0);
});

test('map proposals open the shared calendar editor and preserve their source cache',async ({page})=>{
  const requests=await setup(page);
  await page.getByRole('button',{name:'Plan with AI',exact:true}).click();
  await page.locator('.hexora-chat-composer textarea').fill('Visit Garden tomorrow');
  await page.getByRole('button',{name:'Prepare proposal',exact:true}).click();
  await page.getByRole('button',{name:'Edit proposal',exact:true}).click();
  await expect(page.getByRole('tab',{name:/^Calendar/})).toHaveAttribute('aria-selected','true');
  await expect(page.getByLabel('Title',{exact:true})).toHaveValue('Garden visit');
  expect(requests.filter(r=>r.path.endsWith('/confirm'))).toHaveLength(0);
  const editor=page.locator('.calendar-event-editor');
  await editor.getByRole('combobox',{name:'Clients',exact:true}).selectOption('c1');
  await editor.getByRole('combobox',{name:'Services',exact:true}).selectOption('s1');
  await editor.getByRole('button',{name:'Review and save',exact:true}).click();
  const feedbackDecision3 = answerConfirmation(page, 'accept');
  await editor.getByRole('button',{name:'Confirm and save',exact:true}).click();
  await feedbackDecision3;
  await expect(editor).toHaveCount(0);
  await page.getByRole('tab',{name:'Map',exact:true}).click();
  await expect(page.getByText('Changes saved',{exact:true})).toBeVisible();
  expect(requests.filter(r=>r.path.endsWith('/confirm'))).toHaveLength(1);
});
test('uncertain confirmation blocks a duplicate write across view switches',async ({page})=>{
  await setup(page);
  let confirms=0;
  await page.route('**/api/insights/chat/events/confirm',route=>{confirms++;return route.fulfill({status:500,json:{message:'Uncertain'}});});
  await page.getByRole('button',{name:'Plan with AI',exact:true}).click();
  await page.locator('.hexora-chat-composer textarea').fill('Visit Garden tomorrow');
  await page.getByRole('button',{name:'Prepare proposal',exact:true}).click();
  const feedbackDecision4 = answerConfirmation(page, 'accept');
  await page.getByRole('button',{name:'Confirm and save',exact:true}).click();
  await feedbackDecision4;
  await expect(page.getByRole('button',{name:'Confirm and save',exact:true})).toBeDisabled();
  await page.locator('.map-workspace').getByRole('button',{name:'Map',exact:true}).click();
  await page.getByRole('button',{name:'Plan with AI',exact:true}).click();
  await expect(page.getByRole('button',{name:'Confirm and save',exact:true})).toBeDisabled();
  expect(confirms).toBe(1);
});

test('Spanish dark planner fits desktop and narrow screens',async ({page},info)=>{
  await page.setViewportSize({width:info.project.name === 'mobile' ? 320 : 1280,height:850});
  await setup(page,'owner',true,'es');
  await page.getByRole('button',{name:'Planificar con IA',exact:true}).click();
  await page.locator('.hexora-chat-composer textarea').fill('Organiza mis visitas');
  await page.getByRole('button',{name:'Preparar propuesta',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Garden visit'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({path:`/tmp/hexora-planning-${info.project.name}.png`,fullPage:true});
});
