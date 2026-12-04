import { answerConfirmation } from './confirmation-test';
import { test, expect, type Page } from "@playwright/test";
async function setup(page: Page, opts: {denied?: boolean; fail?: string; es?: boolean} = {}) {
  const writes: any[] = [];
  let service: any = { id: "s1", groupId: "g1", name: "Garden", defaultMinutes: null, isActive: true, workEnvironment: "outdoor", weatherSensitive: true, color: "#10b981" };
  await page.addInitScript(() => { sessionStorage.setItem("hexora.react.session",JSON.stringify({accessToken:"fixture",refreshToken:"fixture"})); sessionStorage.setItem("hexora.react.business.u1","g1"); });
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown = {};
    if (path === "/api/auth/profile") data = {_id:"u1",userName:"tester"};
    else if(path === "/api/users/me/preferences") data = {locale:opts.es?"es":"en",themeMode:opts.es?"dark":"light",navigationDisplayMode:"iconsOnly"};
    else if(path === "/api/groups/user/tester") data = [{_id:"g1",name:"One"}];
    else if(path.endsWith("/permissions")) data = {groupId:"g1",currentUserRole:"member",permissions:{canViewAllData:!opts.denied,canManageBilling:false}};
    else if(path.startsWith("/api/services")) {
      if(route.request().method() !== "GET") {
        writes.push({method:route.request().method(),body:route.request().postDataJSON()});
        if(opts.fail === "network") return route.abort();
        if(opts.fail === "duplicate") return route.fulfill({status:409,json:{error:"Duplicate"}});
        service = {...service,...route.request().postDataJSON()}; data=service;
      } else if(path === "/api/services/s1") data=service;
      else data={items:[service],total:1,limit:50,skip:0,hasMore:false};
    }
    await route.fulfill({json:data});
  });
  await page.goto("./services");
  return writes;
}
test("creates a service with all Flutter fields and optional duration",async({page})=>{
  const writes=await setup(page);
  await page.getByRole("button",{name:"Add service",exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Add service",exact:true});
  await dialog.getByLabel("Service name",{exact:true}).fill("Pool maintenance");
  await dialog.getByLabel("Work environment",{exact:true}).selectOption("mixed");
  await dialog.getByRole("checkbox",{name:/Weather sensitive/}).check();
  await dialog.getByRole("checkbox",{name:/Active service/}).uncheck();
  await dialog.getByRole("button",{name:"Color #8b5cf6",exact:true}).click();
  await dialog.getByRole("button",{name:"Add service",exact:true}).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Service saved.",{exact:true})).toBeVisible();
  expect(writes).toEqual([{method:"POST",body:{groupId:"g1",name:"Pool maintenance",defaultMinutes:null,color:"#8b5cf6",workEnvironment:"mixed",weatherSensitive:true,isActive:false}}]);
  await expect(page.getByRole("button",{name:"Pool maintenance",exact:true})).toBeVisible();
});
test("edits from the row menu and preserves existing defaults",async({page})=>{
  const writes=await setup(page);
  await page.getByRole("button",{name:"More actions: Garden",exact:true}).click();
  await page.getByRole("menuitem",{name:"Edit service",exact:true}).click();
  const dialog=page.getByRole("dialog");
  await expect(dialog.getByLabel("Service name",{exact:true})).toHaveValue("Garden");
  await dialog.getByLabel("Default duration (minutes)",{exact:true}).fill("90");
  await dialog.getByRole("button",{name:"Save changes",exact:true}).click();
  await expect(dialog).toHaveCount(0);
  expect(writes[0]).toMatchObject({method:"PATCH",body:{name:"Garden",defaultMinutes:90,color:"#10b981",workEnvironment:"outdoor",weatherSensitive:true,isActive:true}});
});
for(const fail of ["duplicate","network"]) test(`retains input after ${fail} failure and protects retry`,async({page})=>{
  const writes=await setup(page,{fail});
  await page.getByRole("button",{name:"Add service",exact:true}).click();
  const dialog=page.getByRole("dialog");
  await dialog.getByLabel("Service name",{exact:true}).fill("New service");
  await dialog.getByRole("button",{name:"Add service",exact:true}).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog.getByLabel("Service name",{exact:true})).toHaveValue("New service");
  if(fail === "network") {
    await expect(dialog.getByRole("button",{name:"Add service",exact:true})).toBeDisabled();
    await dialog.getByRole("button",{name:"Close",exact:true}).click();
    await page.getByRole("button",{name:"Resume editing",exact:true}).click();
    await expect(page.getByRole("dialog").getByRole("button",{name:"Add service",exact:true})).toBeDisabled();
  } else await expect(dialog.getByRole("button",{name:"Add service",exact:true})).toBeEnabled();
  expect(writes).toHaveLength(1);
});
test("Spanish dark editor fits mobile and cancellation preserves unsaved input",async({page})=>{
  await setup(page,{es:true});
  await page.getByRole("button",{name:"Añadir servicio",exact:true}).click();
  const dialog=page.getByRole("dialog");
  await dialog.getByLabel("Nombre del servicio",{exact:true}).fill("Piscina");
  const feedbackDecision1 = answerConfirmation(page, 'dismiss');
  await dialog.getByRole("button",{name:"Cancelar",exact:true}).click();
  await feedbackDecision1;
  await expect(dialog.getByLabel("Nombre del servicio",{exact:true})).toHaveValue("Piscina");
  const box=await dialog.boundingBox();expect(box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.screenshot({path:test.info().outputPath("services-editor.png")});
});
test("denied access exposes no service creation",async({page})=>{
  const writes=await setup(page,{denied:true});
  await expect(page.getByRole("button",{name:"Add service",exact:true})).toHaveCount(0);
  expect(writes).toHaveLength(0);
});

test("service filters and compact rows remain usable with contextual actions",async({page,isMobile})=>{
  await setup(page);
  const row=page.locator(".services-workspace tbody tr").first();
  await expect(row).toContainText("Garden");
  if(!isMobile) expect((await row.boundingBox())!.height).toBe(44);
  await expect(row.locator('[data-column="actions"] button')).toHaveCount(1);
  await page.getByRole("button",{name:"Filter and sort: Service",exact:true}).click();
  await page.getByRole("dialog").getByLabel("Contains",{exact:true}).fill("Missing");
  await page.getByRole("dialog").getByRole("button",{name:"Apply",exact:true}).click();
  await expect(page.locator(".services-workspace tbody tr")).toHaveCount(0);
  await page.getByRole("button",{name:"Clear column filters",exact:true}).click();
  await expect(page.locator(".services-workspace tbody tr")).toHaveCount(1);
});

for (const viewport of [{ width: 320, height: 568 }, { width: 667, height: 320 }]) {
  test(`service editor remains reachable at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await setup(page, { es: true });
    await page.getByRole("button", { name: "Añadir servicio", exact: true }).click();
    const dialog = page.getByRole("dialog");
    const name = dialog.getByLabel("Nombre del servicio", { exact: true });
    await name.fill("Mantenimiento de jardines y piscinas — prueba móvil");
    expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    expect((await name.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const cancel = dialog.getByRole("button", { name: "Cancelar", exact: true });
    await cancel.scrollIntoViewIfNeeded();
    await expect(cancel).toBeInViewport();
    const feedbackDecision2 = answerConfirmation(page, 'dismiss');
    await cancel.click();
    await feedbackDecision2;
  await expect(name).toHaveValue("Mantenimiento de jardines y piscinas — prueba móvil");
    await page.setViewportSize({ width: 390, height: 480 });
    await expect(name).toHaveValue("Mantenimiento de jardines y piscinas — prueba móvil");
    expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  });
}
