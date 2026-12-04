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
    else if(path.startsWith("/api/providers")) {
      if(route.request().method() !== "GET") {
        writes.push({method:route.request().method(),body:route.request().postDataJSON()});
        if(opts.fail === "network") return route.abort();
        if(opts.fail === "duplicate") return route.fulfill({status:409,json:{error:"Duplicate"}});
        service = {...service,...route.request().postDataJSON()}; data=service;
      } else if(path === "/api/providers/s1") data=service;
      else data={providers:[service]};
    }
    await route.fulfill({json:data});
  });
  await page.goto("./providers");
  return writes;
}
test("creates provider with full contact, address and notes", async ({page}) => {
 const writes=await setup(page);
 await page.getByRole("button",{name:"Add provider",exact:true}).click();
 const d=page.getByRole("dialog");
 for (const [label,value] of Object.entries({"Provider name":"Supplies", "Tax ID":"B123", "Email":"INFO@example.com", "Phone":"+34 123", "Street":"Main", "Additional address details":"Floor 2", "City":"Denia", "Province":"Alicante", "Postal code":"03700", "Country":"Spain", "Notes":"Call first"})) await d.getByLabel(label,{exact:true}).fill(value);
 await d.getByRole("button",{name:"Add provider",exact:true}).click();
 await expect(d).toHaveCount(0);
 await expect(page.getByText("Provider saved.",{exact:true})).toBeVisible();
 expect(writes).toEqual([{method:"POST",body:{groupId:"g1",name:"Supplies",taxId:"B123",email:"info@example.com",phone:"+34 123",notes:"Call first",address:{street:"Main",extra:"Floor 2",city:"Denia",province:"Alicante",postalCode:"03700",country:"Spain"}}}]);
 await expect(page.getByRole("button",{name:"Supplies",exact:true})).toBeVisible();
 await expect(page.getByText("Call first",{exact:true})).toBeVisible();
});
for(const fail of ["duplicate","network"]) test(`retains provider input after ${fail}`,async({page})=>{
 const writes=await setup(page,{fail});
 await page.getByRole("button",{name:"Add provider",exact:true}).click();
 const d=page.getByRole("dialog");
 await d.getByLabel("Provider name").fill("Supplier");
 await d.getByRole("button",{name:"Add provider",exact:true}).click();
 await expect(d.getByRole("alert")).toBeVisible();
 await expect(d.getByLabel("Provider name")).toHaveValue("Supplier");
 if(fail === "network") await expect(d.getByRole("button",{name:"Add provider",exact:true})).toBeDisabled();
 else await expect(d.getByRole("button",{name:"Add provider",exact:true})).toBeEnabled();
 expect(writes).toHaveLength(1);
});
test("Spanish dark form protects unsaved input and fits viewport",async({page})=>{
 await setup(page,{es:true});
 await page.getByRole("button",{name:"Añadir proveedor",exact:true}).click();
 const d=page.getByRole("dialog");
 await d.getByLabel("Nombre del proveedor").fill("Proveedor");
 const feedbackDecision1 = answerConfirmation(page, 'dismiss');
 await d.getByRole("button",{name:"Cancelar",exact:true}).click();
 await feedbackDecision1;
  await expect(d.getByLabel("Nombre del proveedor")).toHaveValue("Proveedor");
 expect((await d.boundingBox())!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
 await page.screenshot({path:test.info().outputPath("provider.png")});
});
test("denied access hides provider creation",async({page})=>{
 await setup(page,{denied:true});
 await expect(page.getByRole("button",{name:"Add provider",exact:true})).toHaveCount(0);
});

for (const viewport of [{ width: 320, height: 568 }, { width: 667, height: 320 }]) {
  test(`provider editor remains reachable at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await setup(page, { es: true });
    await page.getByRole("button", { name: "Añadir proveedor", exact: true }).click();
    const dialog = page.getByRole("dialog");
    const name = dialog.getByLabel("Nombre del proveedor", { exact: true });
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
