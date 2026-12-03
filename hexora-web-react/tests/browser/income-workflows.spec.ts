import { autoConfirm, answerConfirmation } from './confirmation-test';
import { test, expect, type Page } from "@playwright/test";

async function fixture(page: Page, denied = false) {
  const writes: { path: string; body: unknown }[] = [];
  let seriesStatus = "active";
  await page.route("**/api/**", async route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    let data: unknown;
    if (path === "/api/auth/login") data = { accessToken: "fixture", refreshToken: "fixture" };
    else if (path === "/api/auth/profile") data = { _id: "u", userName: "tester" };
    else if (path === "/api/users/me/preferences") data = { locale: "en", themeMode: "light", navigationLayout: "split", navigationDisplayMode: "automatic" };
    else if (path === "/api/groups/user/tester") data = [{ _id: "b", name: "One", features: { premiumEmail: true } }];
    else if (path.endsWith("/permissions")) data = { groupId: "b", currentUserRole: denied ? "member" : "owner", permissions: { canViewAllData: !denied, canManageBilling: !denied } };
    else if (path === "/api/announcements") data = { announcements: [] };
    else if (path === "/api/mail/templates/recommendations/invoices") data = {items:[]};
    else if (request.method() !== "GET") {
      writes.push({ path, body: request.postData() ? request.postDataJSON() : undefined });
      if (path.endsWith("/r")) seriesStatus = request.postDataJSON().status;
      data = path === "/api/mail/send" ? {ok:true,messageId:"msg"} : path.endsWith("/convert-to-invoice") ? {ok:true,presupuestoId:"d",invoiceId:"i",invoice:{id:"i",groupId:"b",status:"draft"}} : { _id: "saved", groupId: "b", ...request.postDataJSON() };
    }
    else if (path === "/api/clients") data = [{ _id: "c", groupId: "b", name: "Client", billing: {email: "recipient@example.com"}, isActive: true, entityType: "Company", propertyKind: "Office" }];
    else if (path === "/api/clients/c") data = {_id:"c",groupId:"b",name:"Client",billing:{email:"recipient@example.com"}};
    else if (path === "/api/mail/footers/default") data = {footer:null};
    else if (path === "/api/clients/c/invoice-stats") data = { clientId: "c", clientName: "Client", months: [{ month: "2026-11", issuedCount: 1, issuedTotal: 121, draftCount: 0, draftTotal: 0, voidCount: 0, voidTotal: 0 }] };
    else if (path === "/api/recurring-invoices" || path === "/api/recurring-receipts") data = [{ _id: "r", groupId: "b", status: seriesStatus, name: "Monthly", clientId: "c", frequency: "monthly", nextRunAt: "2026-12-10" }];
    else if (path.endsWith("/group/b")) data = [{ _id: "d", groupId: "b", clientId: "c", invoiceNumber: "I-1", presupuestoNumber: "Q-1", clientName: "Client", status: "issued", total: 121 }];
    else if (path === "/api/invoices/d" || path === "/api/presupuestos/d") data = { _id: "d", groupId: "b", status: "issued" };
    else if (path === "/api/mail/account") data = { configured: true, emailAddress: "office@example.com" };
    else return route.fulfill({ status: 404, json: {} });
    await route.fulfill({ json: data });
  });
  await page.addInitScript(() => sessionStorage.setItem("hexora.react.session", JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" })));
  await page.goto("./");
  await page.getByRole("button", { name: "One", exact: true }).click();
  await expect(page.locator(".app-shell")).toBeVisible();
  return writes;
}

test("all seven income workflows have native content and confirmation-gated actions", async ({ page }) => {
  const writes = await fixture(page);
  await autoConfirm(page);
  await page.goto("./organizeClients");
  await page.getByRole("combobox", { name: "Client", exact: true }).selectOption("c");
  await page.getByLabel("Category", { exact: true }).fill("Commercial");
  await page.getByRole("button", { name: "Review and assign" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  expect(writes.some(w => w.path === "/api/clients/c")).toBe(true);
  await page.goto("./incomeAnalysis");
  await page.getByRole("combobox", { name: "Client", exact: true }).selectOption("c");
  await expect(page.getByRole("cell", { name: "2026-11", exact: true })).toBeVisible();
  await page.goto("./createClientService");
  await page.getByLabel("Client name", { exact: true }).fill("New client");
  await page.getByRole("button", { name: "Review and create" }).click();
  await page.getByRole("dialog", { name: "Review and create client" }).getByRole("button", { name: "Create client", exact: true }).click();
  await expect(page.getByRole("region", { name: "Notifications" }).getByText("Client created successfully", { exact: true })).toBeVisible();
  expect(writes.find(w => w.path === "/api/clients")?.body).toMatchObject({ name: "New client", documentTypes: ["invoice", "receipt"] });
  for (const destination of ["recurringInvoices", "recurringReceipts"]) {
    await page.goto("./" + destination);
    await expect(page.getByText("Monthly", { exact: true }).first()).toBeVisible();
  }
  await page.getByRole("button", { name: "More actions: Monthly", exact: true }).click();
  await page.getByRole("menuitem", { name: "Pause", exact: true }).click();
  await expect(page.locator("tbody tr")).toContainText("Paused");
  await page.goto("./convertQuotation");
  await page.getByRole("combobox", { name: "Issued document", exact: true }).selectOption("d");
  await page.getByRole("button", { name: "Review and confirm" }).click();
  await expect(page.getByText(/Draft invoice created/)).toBeVisible();
  expect(writes.some(w => w.path === "/api/presupuestos/d/convert-to-invoice")).toBe(true);
  await page.goto("./invoiceSends");
  await page.getByRole("checkbox", { name: "Client", exact: true }).check();
  await page.getByRole("button", { name: "Review sending", exact: true }).click();
  expect(writes.some(w => w.path === "/api/mail/send")).toBe(false);
  await page.getByRole("button", { name: "Confirm and send (1)", exact: true }).click();
  await expect(page.getByRole("status").filter({hasText:"1 sent"})).toBeVisible();
  expect(writes.find(w => w.path === "/api/mail/send")?.body).toMatchObject({invoiceIds:["d"],attachInvoicePdf:true});
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("income workflows deny unauthorized direct routes and never write", async ({ page }) => {
  const writes = await fixture(page, true);
  for (const destination of ["organizeClients", "incomeAnalysis", "createClientService", "recurringInvoices", "invoiceSends", "convertQuotation", "recurringReceipts"]) {
    await page.goto("./" + destination);
    await expect(page.getByText("You do not have permission to view data for this business.")).toBeVisible();
  }
  expect(writes).toEqual([]);
});

test("income creation preserves a failed draft and locks uncertain writes", async ({ page }) => {
  await fixture(page);
  let attempts = 0;
  await page.route("**/api/services", async route => {
    attempts++;
    await route.fulfill({ status: 500, json: { message: "Uncertain server result" } });
  });
  await autoConfirm(page);
  await page.goto("./createClientService");
  await page.getByRole("combobox", { name: "Create", exact: true }).selectOption("service");
  await page.getByLabel("Name", { exact: true }).fill("Cleaning");
  await page.getByLabel("Duration in minutes", { exact: true }).fill("45");
  await page.getByRole("button", { name: "Review and create" }).click();
  await expect(page.getByRole("alert")).toContainText("Uncertain result");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Cleaning");
  await expect(page.getByRole("button", { name: "Review and create" })).toBeDisabled();
  expect(attempts).toBe(1);
});


test("recurring receipt table menus preserve pause and cancellation confirmation", async ({ page, isMobile }) => {
  const writes = await fixture(page);
  await page.goto("./recurringReceipts");
  const row = page.locator(".data-table tbody tr");
  await expect(row).toContainText("Monthly");
  if (!isMobile) expect((await row.boundingBox())!.height).toBe(44);
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toHaveCount(0);
  const trigger = page.getByRole("button", { name: "More actions: Monthly", exact: true });
  await trigger.click();
  const feedbackDecision1 = answerConfirmation(page, 'accept');
  await page.getByRole("menuitem", { name: "Pause", exact: true }).click();
  await feedbackDecision1;
  await expect(row).toContainText("Paused");
  expect(writes).toContainEqual({ path: "/api/recurring-receipts/r", body: { status: "paused" } });
  await trigger.click();
  await expect(page.getByRole("menuitem", { name: "Resume", exact: true })).toBeVisible();
  const feedbackDecision2 = answerConfirmation(page, 'dismiss');
  await page.getByRole("menuitem", { name: "Cancel series", exact: true }).click();
  await feedbackDecision2;
  expect(writes.filter(w => w.path.endsWith("/cancel"))).toHaveLength(0);
  await trigger.click();
  const feedbackFinal = answerConfirmation(page, 'accept');
  await page.getByRole("menuitem", { name: "Cancel series", exact: true }).click();
  await feedbackFinal;
  await expect.poll(() => writes.filter(w => w.path.endsWith("/cancel")).length).toBe(1);
});

for (const locale of ["es", "en"]) {
  test(`recurring receipts readable list, search and pagination in ${locale}`, async ({ page }, info) => {
    await fixture(page);
    await page.route("**/api/users/me/preferences", route => route.fulfill({ json: { locale, themeMode: locale === "es" ? "dark" : "light", navigationDisplayMode: "iconsOnly" } }));
    await page.route("**/api/recurring-receipts?*", route => route.fulfill({ json: Array.from({ length: 28 }, (_, i) => ({ _id: `r${i}`, groupId: "b", name: `Service ${String(i).padStart(2, "0")}`, status: i === 27 ? "paused" : "active", frequency: "bimensual", nextRunAt: "2026-12-26T18:34:00.000Z", clientId: { _id: `c${i}`, name: `Client ${i}` } })) }));
    await page.goto("./recurringReceipts");
    const screen = page.locator(".recurring-series-page");
    await expect(screen.locator("tbody tr")).toHaveCount(25);
    await expect(screen.locator("tbody")).not.toContainText("2026-12-26T");
    await expect(screen.locator("tbody tr").first()).toContainText(locale === "es" ? "Activa" : "Active");
    await expect(screen.locator("tbody tr").first()).toContainText(locale === "es" ? "Bimensual" : "Every two months");
    await screen.getByRole("button", { name: locale === "es" ? "Siguiente" : "Next", exact: true }).click();
    await expect(screen.locator("tbody tr")).toHaveCount(3);
    const search = screen.getByRole("textbox", { name: locale === "es" ? "Buscar serie o cliente" : "Search series or client" });
    await search.fill("Client 27");
    await expect(screen.locator("tbody tr")).toHaveCount(1);
    await expect(screen.locator("tbody")).toContainText("Service 27");
    await search.fill("No match");
    await expect(screen.getByRole("heading", { name: locale === "es" ? "No hay coincidencias" : "No matching series" })).toBeVisible();
    await screen.getByRole("button", { name: locale === "es" ? "Restablecer filtros" : "Reset filters" }).click();
    await expect(screen.locator("tbody tr")).toHaveCount(25);
    await page.screenshot({ path: info.outputPath(`recurring-${locale}.png`) });
    await page.setViewportSize({ width: 320, height: 900 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

for (const language of ["en", "es"]) {
  test(`responsive recurring receipt panel retains list and guarded actions in ${language}`, async ({ page }, info) => {
    const writes = await fixture(page);
    await page.route("**/api/users/me/preferences", route => route.fulfill({ json: { locale: language, themeMode: language === "es" ? "dark" : "light", navigationDisplayMode: "iconsOnly" } }));
    await page.goto("./recurringReceipts");
    const screen = page.locator(".recurring-series-page");
    const search = screen.getByRole("textbox", { name: language === "es" ? "Buscar serie o cliente" : "Search series or client" });
    await expect(screen.locator("tbody tr")).toHaveCount(1);
    await search.fill("Monthly");
    await expect(search).toHaveValue("Monthly");
    for (const width of [320, 600, 720, 900]) {
      await page.setViewportSize({ width, height: 900 });
      const opener = screen.getByRole("button", { name: "Monthly", exact: true });
      await opener.click();
      const panel = page.getByRole("dialog", { name: "Monthly", exact: true });
      await expect(panel).toBeVisible();
      await expect.poll(() => panel.evaluate(el => el.getAnimations().filter(a => a.playState === "running").length)).toBe(0);
      const box = (await panel.boundingBox())!;
      expect(box.width).toBeLessThanOrEqual(width);
      if (width <= 720) { expect(box.x).toBe(0); expect(box.width).toBe(width); }
      await expect(panel.getByRole("button", { name: language === "es" ? "Pausar" : "Pause", exact: true })).toBeVisible();
      if (width === 320) await page.screenshot({ path: info.outputPath(`receipt-panel-${language}.png`) });
      await page.keyboard.press("Escape");
      await expect(panel).toHaveCount(0);
      await expect(opener).toBeFocused();
      await expect(search).toHaveValue("Monthly");
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    await page.setViewportSize({ width: 360, height: 800 });
    await screen.locator(".recurring-mobile-filters > summary").click();
    await expect(screen.locator(".recurring-mobile-filters button")).toHaveCount(4);
    await screen.getByRole("button", { name: "Monthly", exact: true }).click();
    const panel = page.getByRole("dialog", { name: "Monthly", exact: true });
    const feedbackDecision4 = answerConfirmation(page, 'dismiss');
    await panel.getByRole("button", { name: language === "es" ? "Pausar" : "Pause", exact: true }).click();
    await feedbackDecision4;
  expect(writes).toEqual([]);
    const feedbackDecision5 = answerConfirmation(page, 'accept');
    await panel.getByRole("button", { name: language === "es" ? "Pausar" : "Pause", exact: true }).click();
    await feedbackDecision5;
  await expect(panel.getByRole("button", { name: language === "es" ? "Reanudar" : "Resume", exact: true })).toBeVisible();
    expect(writes).toHaveLength(1);
    await panel.getByRole("button", { name: language === "es" ? "Volver a las series" : "Back to series" }).click();
    await expect(panel).toHaveCount(0);
    await expect(screen.locator("tbody tr")).toContainText(language === "es" ? "Pausada" : "Paused");
  });
}

test("recurring receipt table fills remaining workspace height", async ({page,isMobile}, info) => {
  await fixture(page);
  await page.route("**/api/recurring-receipts?*", route => route.fulfill({ json: Array.from({length:28},(_,i) => ({_id:`r${i}`,groupId:"b",name:`Series ${i}`,status:"active",nextRunAt:"2026-12-10"})) }));
  await page.goto("./recurringReceipts");
  const scroller = page.locator(".recurring-series-page .table-scroll");
  await expect(scroller.locator("tbody tr")).toHaveCount(25);
  if (!isMobile) {
    const first = (await scroller.boundingBox())!.height;
    await page.setViewportSize({width:1440,height:1100});
    await expect.poll(async () => (await scroller.boundingBox())!.height).toBeGreaterThan(first + 150);
    expect(await page.locator('.workspace-content').evaluate(el => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    await scroller.evaluate(el => {el.scrollTop = el.scrollHeight;});
    const header = (await scroller.locator('thead').boundingBox())!;
    expect(Math.abs(header.y - (await scroller.boundingBox())!.y)).toBeLessThan(2);
    await expect(page.locator('.recurring-series-pagination')).toBeInViewport();
  } else await expect(scroller).toHaveCSS('max-height','none');
  await expect(page.getByRole("textbox",{name:"Search series or client"})).toBeVisible();
  await page.screenshot({path:info.outputPath('recurring-receipt-height.png')});
});

for(const existingDraft of [false,true]) test(`quotation conversion verifies ${existingDraft?'recovered':'new'} draft and preserves filtered selection`,async({page})=>{
 await fixture(page);let writes=0;
 await page.route('**/api/presupuestos/d/convert-to-invoice',route=>{writes++;return route.fulfill({json:{ok:true,presupuestoId:'d',invoiceId:'i',existingDraft,invoice:{id:'i',groupId:'b',status:'draft'}}});});
 await autoConfirm(page);await page.goto('./convertQuotation');
 const select=page.getByRole('combobox',{name:'Issued document',exact:true});
 await select.selectOption('d');await page.getByLabel('Search documents (up to 100 results)').fill('no match');await expect(select).toHaveValue('d');
 await page.getByRole('button',{name:'Review and confirm'}).click();
 await expect(page.getByText(existingDraft?/Existing draft invoice recovered/:/Draft invoice created/)).toBeVisible();
 await expect(select).toHaveValue('');
 await page.getByLabel('Search documents (up to 100 results)').fill('');await select.selectOption('d');
 await expect(page.getByRole('button',{name:'Review and confirm'})).toBeEnabled();expect(writes).toBe(1);
});
for(const failure of ['timeout','foreign']) test(`quotation conversion blocks retries after ${failure}`,async({page})=>{
 await fixture(page);let writes=0;
 await page.route('**/api/presupuestos/d/convert-to-invoice',route=>{writes++;return route.fulfill(failure==='timeout'?{status:408,json:{}}:{json:{ok:true,presupuestoId:'d',invoiceId:'i',invoice:{id:'i',groupId:'other',status:'draft'}}});});
 await autoConfirm(page);await page.goto('./convertQuotation');
 await page.getByRole('combobox',{name:'Issued document',exact:true}).selectOption('d');
 await page.getByRole('button',{name:'Review and confirm'}).click();
 await expect(page.getByText('Uncertain result. Check the records before repeating this operation.')).toBeVisible();
 await expect(page.getByRole('button',{name:'Review and confirm'})).toBeDisabled();expect(writes).toBe(1);
});
