import { answerConfirmation } from './confirmation-test';
import { test, expect, type Page } from "@playwright/test";
async function setup(page: Page, readOnly = false) {
  const writes: string[] = [];
  await page.addInitScript(() => {
    sessionStorage.setItem("hexora.react.session", JSON.stringify({accessToken:"fixture",refreshToken:"fixture"}));
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  const records = [
    {_id:"proposal", presupuestoNumber:"P-1", presupuestoKind:"document", proposalTemplate:{title:"Garden maintenance"}},
    {_id:"legacy", presupuestoNumber:"P-2", proposalTemplate:{title:"Legacy commercial"}},
    {_id:"quote", presupuestoNumber:"Q-1", presupuestoKind:"structured", proposalTemplate:{title:"Must not reclassify"}},
    {_id:"oldquote", presupuestoNumber:"Q-2"},
  ].map(r => ({groupId:"g1", status:"issued", clientName:"Customer", currency:"EUR", totals:{total:121}, ...r}));
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname.replace("/api", "");
    let data: unknown = {};
    if (path === "/auth/profile") data = {_id:"u1",userName:"tester"};
    else if (path === "/users/me/preferences") data = {locale:"en",themeMode:"light",lightThemeVariant:"blue",navigationDisplayMode:"automatic"};
    else if (path === "/groups/user/tester") data = [{_id:"g1",name:"One"},{_id:"g2",name:"Two"}];
    else if (path.endsWith("/permissions")) data = {groupId:path.split("/")[2],currentUserRole:readOnly ? "member" : "owner",permissions:{canViewAllData:true,canManageBilling:!readOnly}};
    else if (path === "/presupuestos/group/g1") data = records;
    else if (path === "/presupuestos/group/g2") data = [];
    else if (path === "/presupuestos/quote") data = records[2];
    else if (path === "/presupuestos/quote/convert-to-invoice") { writes.push(path); data = {presupuestoId:"quote",invoiceId:"invoice"}; }
    else if (path === "/clients") data = [];
    await route.fulfill({json:data});
  });
  await page.goto("./proposals");
  await expect(page.locator(".quotation-list tbody tr")).toHaveCount(2);
  return writes;
}
async function select(page: Page, branch: string, leaf: string) {
  const trigger = page.locator('.navigation-tree > ul > li > button[aria-expanded]').filter({visible:true}).and(page.getByRole("button",{name:branch,exact:true}));
  if (await trigger.getAttribute("aria-haspopup") === "dialog") {
    await trigger.click();
    await page.getByRole("dialog",{name:branch,exact:true}).getByRole("button",{name:leaf,exact:true}).click();
  } else {
    if (await trigger.getAttribute("aria-expanded") !== "true") await trigger.click();
    await trigger.locator('..').getByRole("button",{name:leaf,exact:true}).last().click();
  }
}
test("separate modules preserve classification, filters, tabs, and sidebar ancestry", async ({page}, info) => {
  await setup(page);
  const list = page.locator(".quotation-list");
  await expect(list.getByRole("heading",{name:"Proposals",exact:true})).toBeVisible();
  await expect(list).toContainText("Garden maintenance");
  await expect(list).not.toContainText("Q-1");
  await expect(list.getByRole("button",{name:"New proposal",exact:true})).toBeVisible();
  await expect(list.getByRole("button",{name:"New quotation",exact:true})).toHaveCount(0);
  await list.getByRole("textbox",{name:"Search proposals or customers"}).fill("Garden");
  await expect(list.locator("tbody tr")).toHaveCount(1);
  await select(page,"Quotations","Quotations");
  await expect(list.getByRole("heading",{name:"Quotations",exact:true})).toBeVisible();
  await expect(list.locator("tbody tr")).toHaveCount(2);
  await expect(list).not.toContainText("P-1");
  await expect(list.getByRole("button",{name:"New proposal",exact:true})).toHaveCount(0);
  await expect(list.getByRole("button",{name:"New quotation",exact:true})).toBeVisible();
  if (info.project.name === "desktop") {
    await expect(page.locator('.navigation-tree > ul > li > button[aria-expanded]').and(page.getByRole("button",{name:"Proposals",exact:true}))).toHaveAttribute("aria-expanded","true");
    await expect(page.locator('.navigation-tree > ul > li > button[aria-expanded]').and(page.getByRole("button",{name:"Quotations",exact:true}))).toHaveAttribute("aria-expanded","true");
  }
  await page.getByRole("tab",{name:"Proposals",exact:true}).click();
  await expect(list.getByRole("textbox",{name:"Search proposals or customers"})).toHaveValue("Garden");
  await expect(list.locator("tbody tr")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator(".sidebar").evaluate(el => { el.scrollTop = 0; });
  await page.screenshot({path:info.outputPath("independent-modules.png")});
});
test("conversion selects issued structured quotations and requires confirmation", async ({page}) => {
  const writes = await setup(page);
  await select(page,"Quotations","Convert quotation");
  const source = page.getByRole("combobox",{name:"Issued document",exact:true});
  await expect(source.locator("option")).toHaveCount(3);
  await expect(source).not.toContainText("P-1");
  await source.selectOption("quote");
  const feedbackDecision1 = answerConfirmation(page, 'dismiss');
  await page.getByRole("button",{name:"Review and confirm",exact:true}).click();
  await feedbackDecision1;
  expect(writes).toEqual([]);
  const feedbackFinal = answerConfirmation(page, 'accept');
  await page.getByRole("button",{name:"Review and confirm",exact:true}).click();
  await feedbackFinal;
  await expect.poll(()=>writes.length).toBe(1);
});
test("read-only listings expose neither creation nor conversion", async ({page}) => {
  await setup(page,true);
  await expect(page.locator(".quotation-list").getByRole("button",{name:"New proposal",exact:true})).toHaveCount(0);
  await select(page,"Quotations","Quotations");
  await expect(page.locator(".quotation-list").getByRole("button",{name:"New quotation",exact:true})).toHaveCount(0);
  await expect(page.locator(".navigation-tree").getByRole("button",{name:"Convert quotation",exact:true})).toHaveCount(0);
});

test("conversion refuses a source whose type changed after selection", async ({page}) => {
  const writes = await setup(page);
  await select(page,"Quotations","Convert quotation");
  await page.getByRole("combobox",{name:"Issued document",exact:true}).selectOption("quote");
  await page.route("**/api/presupuestos/quote", route => route.fulfill({json:{_id:"quote",groupId:"g1",status:"issued",presupuestoKind:"document"}}));
  const feedbackDecision3 = answerConfirmation(page, 'accept');
  await page.getByRole("button",{name:"Review and confirm",exact:true}).click();
  await feedbackDecision3;
  await expect(page.getByText("Could not complete. Review the data and try again.",{exact:true})).toBeVisible();
  expect(writes).toEqual([]);
});
