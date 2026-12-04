import { answerConfirmation } from './confirmation-test';
import { openDateRange, applyDateRange, openToolbarFilters, closeToolbarFilters } from "./toolbar-helpers";
import { test, expect, type Page } from "@playwright/test";
import { fixturePdf } from "../fixtures/pdf";
const modules = [
  { path: "invoices", number: "invoiceNumber", owner: "invoiceId" },
  { path: "receipts", number: "receiptNumber", owner: "receiptId" },
  { path: "presupuestos", number: "presupuestoNumber", owner: "presupuestoId" },
];
async function setup(
  page: Page,
  module: (typeof modules)[number],
  foreign = false,
  canManageBilling = true,
  status = "issued",
  locale = "en",
  count = 2,
  banking = false,
) {
  const requests: string[] = [];
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  const documents = Array.from({ length: count }, (_, i) => `${439 + i}-26`).map((number, i) => ({
    _id: `d${i}`,
    groupId: "g1",
    [module.number]: number,
    clientName: "Sueño de Denia IV",
    status,
    issueDate: "2026-11-29",
    currency: "EUR",
    total: 5709.87,
    totals: { total: 5709.87, subtotal: 4718.9, taxTotal: 990.97 },
    paymentStatus: "unpaid",
    paidAmount: 0,
    deliveryStatus: "sent",
    sentAt: "2026-12-01T17:19:00Z",
    deliveryChannel: "manual",
    internalNotes: "Private team note",
    blocks: [
      {
        type: "item",
        description: "Maintenance",
        qty: 1,
        unitPrice: 4718.9,
        lineTotal: 5709.87,
      },
    ],
    lines: [
      {
        description: "Maintenance",
        quantity: 1,
        unitPrice: 5709.87,
        lineTotal: 5709.87,
      },
    ],
  }));
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api", "");
    requests.push(path);
    let data: unknown;
    if (path === "/auth/profile") data = { _id: "u1", userName: "tester" };
    else if (path === "/users/me/preferences")
      data = {
        locale,
        themeMode: "light",
        navigationDisplayMode: "iconsOnly",
      };
    else if (path === "/groups/user/tester")
      data = [{ _id: "g1", name: "One", features: { premiumBanking: banking } }];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling },
      };
    else if (path === `/${module.path}/group/g1` || path === `/${module.path}`)
      data = documents;
    else if (path.endsWith("/history"))
      data = {
        [module.owner]: "d0",
        history: [
          {
            id: "h1",
            changedAt: "2026-11-30T12:00:00Z",
            reason: "Corrected description",
            user: { name: "Michael", userName: "michael" },
            fromVersion: 1,
            toVersion: 2,
            eventType: "issued",
            changes: [{field:"description",oldValue:"Original description",newValue:"Updated description"}],
            changedFields: ["description"],
          },
        ],
      };
    else if (path.endsWith("/pdf"))
      return route.fulfill({
        contentType: "application/pdf",
        body: fixturePdf(),
      });
    else if (path === `/${module.path}/d0` || path === `/${module.path}/d1`)
      data = {
        ...documents[path.endsWith("d0") ? 0 : 1],
        ...(foreign ? { groupId: "g2" } : {}),
      };
    else
      return route.fulfill({
        status: 404,
        json: { message: "Unexpected fixture endpoint" },
      });
    return route.fulfill({ json: data });
  });
  await page.goto(`./${module.path}`);
  // Wide registers open from the number link; narrow invoice lists from the row.
  await page
    .getByRole("button", { name: module.path === "receipts" ? "439-26 Sueño de Denia IV" : "439-26", exact: true })
    .or(page.locator(".document-list-open").filter({ hasText: "439-26" }))
    .first()
    .click();
  return requests;
}
for (const module of modules)
  test(`${module.path}: selection opens summary, lines, history and PDF; navigation and Escape work`, async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const requests = await setup(page, module);
    const panel = page.getByRole("region", { name: "Document details" });
    await expect(
      panel.getByRole("heading", { name: "439-26 Sent" }),
    ).toBeVisible();
    await expect(
      panel.getByText("Sueño de Denia IV", { exact: false }),
    ).toBeVisible();
    if (module.path === "invoices") {
      await expect(panel.getByText("Private team note")).toBeVisible();
      await expect(panel.getByRole("progressbar")).toHaveAttribute(
        "value",
        "0",
      );
    }
    const assertBelowChrome = async () => {
      const bounds = await panel.boundingBox();
      const tabs = await page.locator(".tab-strip").boundingBox();
      const body = await page.locator(".workspace-body").boundingBox();
      expect(bounds!.y).toBeGreaterThanOrEqual(tabs!.y + tabs!.height - 1);
      expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(body!.y + body!.height + 1);
      expect(bounds!.x).toBeGreaterThanOrEqual(body!.x - 1);
    };
    await assertBelowChrome();
    // Both supported main-bar placements must retain the tabs above the panel.
    await page.locator(".app-shell").evaluate(el => el.setAttribute("data-bar-position", "top"));
    await assertBelowChrome();
    await page.locator(".app-shell").evaluate(el => el.setAttribute("data-bar-position", "bottom"));
    await assertBelowChrome();
    await page.screenshot({ path: testInfo.outputPath("summary.png") });
    await panel.getByRole("button", { name: "Lines", exact: true }).click();
    await expect(panel.getByText("Maintenance", { exact: true })).toBeVisible();
    await panel.getByRole("button", { name: "History", exact: true }).click();
    await expect(panel.getByText("Corrected description")).toBeVisible();
    await expect(panel.getByText(/Michael/)).toBeVisible();
    await expect(panel.getByText("Version 1 → 2", {exact:true})).toBeVisible();
    const changes = panel.locator(".history-changes summary");
    await changes.focus();
    await page.keyboard.press("Enter");
    await expect(panel.getByText("Original description", {exact:true})).toBeVisible();
    await expect(panel.getByText("Updated description", {exact:true})).toBeVisible();
    await page.screenshot({path:testInfo.outputPath("history-timeline.png")});
    await changes.click();
    await expect(panel.getByText("Original description", {exact:true})).toBeHidden();
    await panel.getByRole("button", { name: "Preview", exact: true }).click();
    const viewer = panel.locator(".hexora-pdf");
    if (await page.evaluate(() => matchMedia("(pointer: coarse), (max-width: 700px)").matches)) {
      const smallTargets = await viewer.locator(".hexora-pdf-toolbar button, .hexora-pdf-toolbar summary").evaluateAll(nodes => nodes.filter(el => el.getClientRects().length && (el.getBoundingClientRect().width < 44 || el.getBoundingClientRect().height < 44)).map(el => el.getAttribute("aria-label")));
      expect(smallTargets, "PDF touch controls").toEqual([]);
    }
    await expect(viewer.locator("canvas").first()).toBeVisible();
    await expect(viewer.getByText("1 / 3", { exact: true })).toBeVisible();
    await expect(viewer.locator(".hexora-pdf-thumbnails")).toHaveCount(0);
    expect(await viewer.locator(".hexora-pdf-scroll").evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    const compactNavigation = await viewer.locator('.hexora-pdf-overflow').isVisible();
    if(compactNavigation) await viewer.locator('.hexora-pdf-overflow summary').click();
    await viewer.getByRole("button", { name: "Next page", exact: true }).click();
    if(compactNavigation) await viewer.locator('.hexora-pdf-overflow summary').click();
    await expect(viewer.getByText("2 / 3", { exact: true })).toBeVisible();
    await viewer.getByRole("button", { name: "Zoom in", exact: true }).click();
    const zoom = await viewer.locator(".hexora-pdf-toolbar > span").last().textContent();
    await viewer.getByRole("button", { name: "Expand preview", exact: true }).click();
    await expect(viewer).toHaveJSProperty("popover", "manual");
    await expect(viewer.getByText("2 / 3", { exact: true })).toBeVisible();
    await expect(viewer.locator(".hexora-pdf-toolbar > span").last()).toHaveText(zoom!);
    if (testInfo.project.name === "desktop") {
      await viewer.getByRole("button", { name: "Thumbnails", exact: true }).click();
      await viewer.locator(".hexora-pdf-thumbnails").getByRole("button", { name: "Page 3", exact: true }).click();
      await expect(viewer.getByText("3 / 3", { exact: true })).toBeVisible();
      await viewer.getByRole("button", { name: "Previous page", exact: true }).click();
      await viewer.getByRole("button", { name: "Thumbnails", exact: true }).click();
    }
    await page.screenshot({ path: testInfo.outputPath("pdf-expanded.png") });
    await viewer.getByRole("button", { name: "Restore preview", exact: true }).click();
    await expect(viewer.getByText("2 / 3", { exact: true })).toBeVisible();
    await panel.getByRole("button", { name: "Summary", exact: true }).click();
    await panel.getByRole("button", { name: "Preview", exact: true }).click();
    await expect(viewer.locator("canvas").first()).toBeVisible();
    expect(requests.filter(path => path === `/${module.path}/d0/pdf`)).toHaveLength(1);
    if (await viewer.locator(".hexora-pdf-overflow").isVisible()) await viewer.locator(".hexora-pdf-overflow summary").click();
    const downloadLink = viewer.getByRole("link", { name: "Download PDF", exact: true });
    const download = page.waitForEvent("download");
    await downloadLink.click();
    const file = await download;
    const stream = await file.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
    expect(Buffer.concat(chunks).toString()).toBe(fixturePdf());
    await page.screenshot({ path: testInfo.outputPath("pdf-panel.png") });
    expect(requests).toContain(`/${module.path}/d0/pdf`);
    await panel
      .getByRole("button", { name: "Next", exact: true })
      .isEnabled()
      .then(async (enabled) => {
        await panel
          .getByRole("button", {
            name: enabled ? "Next" : "Previous",
            exact: true,
          })
          .click();
      });
    await expect(
      panel.getByRole("heading", { name: "440-26 Sent" }),
    ).toBeVisible();
    await page.evaluate(() => {
      document.documentElement.dataset.theme = "dark";
    });
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    expect(errors).toEqual([]);
  });
test("rejects foreign document detail without exposing its contents", async ({
  page,
}) => {
  await setup(page, modules[0], true);
  const panel = page.getByRole("region", { name: "Document details" });
  await expect(panel.getByRole("alert")).toBeVisible({ timeout: 15000 });
  await expect(panel.getByText("Private team note")).toHaveCount(0);
});

test("corrupt PDFs show a recoverable error without a native preview", async ({ page }) => {
  await setup(page, modules[0]);
  await page.route("**/api/invoices/d0/pdf", route => route.fulfill({ contentType: "application/pdf", body: "%PDF-1.4\n%%EOF" }));
  const panel = page.getByRole("region", { name: "Document details" });
  await panel.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(panel.locator(".hexora-pdf").getByRole("alert")).toContainText("could not be displayed");
  await expect(panel.locator("object, embed, iframe")).toHaveCount(0);
  await expect(panel.getByRole("button", { name: "Retry", exact: true })).toBeVisible();
});

for (const allowed of [true, false]) test(`receipt contextual actions preserve editing permission: ${allowed}`, async ({page}) => {
  await setup(page, modules[1], false, allowed);
  await page.keyboard.press("Escape");
  await page.getByRole("button", {name: "More actions: 439-26", exact: true}).click();
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem", {name: "Edit receipt", exact: true})).toHaveCount(allowed ? 1 : 0);
  if (allowed) await expect(menu.getByRole("menuitem").first()).toHaveText("Edit receipt");
  await menu.getByRole("menuitem", {name: "View details and actions", exact: true}).click();
  await expect(page.getByRole("region", {name: "Document details"})).toBeVisible();
  await page.keyboard.press("Escape");
  if (allowed) {
    await page.getByRole("button", {name: "More actions: 439-26", exact: true}).click();
    await menu.getByRole("menuitem", {name: "Edit receipt", exact: true}).click();
    await expect(page).toHaveURL(/createReceipt/);
  }
});
test("void receipts retain detail actions without editing", async ({page}) => {
  await setup(page, modules[1], false, true, "void");
  await page.keyboard.press("Escape");
  await page.getByRole("button", {name: "More actions: 439-26", exact: true}).click();
  await expect(page.getByRole("menuitem", {name: "Edit receipt", exact: true})).toHaveCount(0);
  await expect(page.getByRole("menuitem", {name: "View details and actions", exact: true})).toBeVisible();
});

for (const width of [320, 390, 768, 1440]) test(`invoice compact filters at ${width}px`, async ({page}) => {
  await page.setViewportSize({width, height: 900});
  await setup(page, modules[0]);
  await page.keyboard.press("Escape");
  const toolbar = page.locator(".compact-page-toolbar");
  await openDateRange(page);
  const dialog = page.locator(".date-range-dialog");
  await dialog.getByLabel("From", {exact:true}).fill("2026-11-01");
  await dialog.getByLabel("To", {exact:true}).fill("2026-11-30");
  await applyDateRange(page);
  await toolbar.getByRole("button", {name:"Refresh",exact:true}).click();
  await openDateRange(page);
  await expect(dialog.getByLabel("From",{exact:true})).toHaveValue("2026-11-01");
  await expect(dialog.getByLabel("To",{exact:true})).toHaveValue("2026-11-30");
  await page.keyboard.press("Escape");
  await closeToolbarFilters(page);
  await toolbar.getByRole("button", {name:"Clear filters",exact:true}).click();
  await expect(toolbar.getByRole("button", {name:"Clear filters",exact:true})).toHaveCount(0);
  expect(await toolbar.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
});

test("Spanish compact invoice filters and date validation", async ({page}) => {
  await page.setViewportSize({width:320,height:900});
  await setup(page, modules[0], false, true, "issued", "es");
  await page.keyboard.press("Escape");
  await openToolbarFilters(page);
  await page.getByRole("combobox", {name:"Pago",exact:true}).selectOption("unpaid");
  await openDateRange(page);
  const dialog = page.locator(".date-range-dialog");
  await dialog.getByRole("button", {name:"Este mes",exact:true}).click();
  await expect(dialog.getByLabel("Desde", {exact:true})).not.toHaveValue("");
  await dialog.getByLabel("Desde", {exact:true}).fill("2026-12-31");
  await dialog.getByLabel("Hasta", {exact:true}).fill("2026-12-01");
  await expect(dialog.getByRole("button",{name:"Aplicar",exact:true})).toBeDisabled();
  await dialog.getByLabel("Desde", {exact:true}).fill("2026-12-01");
  await applyDateRange(page);
  await expect(page.locator(".compact-filter-trigger")).toContainText("2");
});

for (const count of [2,40]) test(`primary table fills workspace with ${count} rows`, async ({page,isMobile}) => {
  await setup(page, modules[0], false, true, "issued", "en", count);
  await page.keyboard.press("Escape");
  const scroller = page.locator(".invoice-results > .table-scroll");
  const footer = scroller.locator("tfoot");
  if (isMobile) {
    // Phones use the document list with natural page scrolling, not a nested scroller.
    const list = page.locator(".invoice-results > .document-list");
    await expect(list).toBeVisible();
    await expect(list).toHaveCSS("max-height", "none");
    await expect(list).not.toHaveCSS("overflow-y", "auto");
    return;
  }
  const height = async () => (await scroller.boundingBox())!.height;
  const initial = await height();
  await page.setViewportSize({width:1440,height:1100});
  await expect.poll(height).toBeGreaterThan(initial + 150);
  const check = async () => {
    const area = (await scroller.boundingBox())!;
    const total = (await footer.boundingBox())!;
    expect(Math.abs(total.y + total.height - area.y - area.height)).toBeLessThan(18);
    expect(await page.locator('.workspace-content').evaluate(el => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    const row = scroller.locator('tbody tr:not(.table-group)').first();
    expect((await row.boundingBox())!.height).toBeLessThan(65);
  };
  await check();
  await scroller.evaluate(el => {el.scrollTop = el.scrollHeight;});
  await check();
  const area = (await scroller.boundingBox())!;
  const head = (await scroller.locator('thead').boundingBox())!;
  expect(Math.abs(head.y - area.y)).toBeLessThan(2);
});

async function setupInvoiceLink(page:Page, options:{premium?:boolean;stale?:boolean;failure?:number;suggestion?:boolean}={}){
 await setup(page,modules[0],false,true,"issued","en",2,options.premium!==false);
 const writes:unknown[]=[];let reads=0;
 const rows=[{_id:"e1",groupId:"g1",amount:5709.87,description:"Customer payment",date:"2026-11-29"},{_id:"e2",groupId:"g1",amount:100,description:"Already linked",invoiceIds:["other"]},{_id:"e3",groupId:"g1",amount:-100,description:"Outgoing"}];
 await page.route("**/api/statements/**",async route=>{
  const path=new URL(route.request().url()).pathname;
  if(path.endsWith("/ai-match-suggestions"))return route.fulfill({json:{entryId:"e1",direction:"income",suggestions:[{suggestionId:"s1",rank:1,direction:"income",totalAmount:5709.87,amountDelta:0,score:1,documents:[{id:"d0",documentKind:"invoice",documentNumber:"439-26",total:5709.87,currency:"EUR"}],apply:{supported:true}},{suggestionId:"s2",rank:2,direction:"income",totalAmount:100,amountDelta:0,score:1,documents:[{id:"unrelated",documentKind:"invoice",documentNumber:"UNRELATED",total:100,currency:"EUR"}],apply:{supported:true}}]}});
  if(path.endsWith("/invoice")){writes.push(route.request().postDataJSON());return route.fulfill(options.failure?{status:options.failure,json:{message:"Link failed"}}:{json:{ok:true,entryId:"e1"}});}
  reads++;return route.fulfill({json:{items:options.stale&&reads>1?[{...rows[0],invoiceIds:["other"]},...rows.slice(1)]:rows,page:1,size:50,total:3,totalPages:1}});
 });
 await page.route("**/api/invoices/group/g1/link-suggestions?**",route=>route.fulfill({json:{suggestions:options.suggestion?[{invoiceId:"d0",entryId:"e1",concept:"Suggested customer payment"}]:[]}}));
 const panel=page.getByRole("region",{name:"Document details"});await panel.getByRole("button",{name:"Link",exact:true}).click();return {panel,writes};
}
test("invoice linking manually confirms the scoped reconciliation and excludes occupied/outgoing entries",async({page})=>{
 const {panel,writes}=await setupInvoiceLink(page);await panel.getByRole("button",{name:"Link manually",exact:true}).click();await expect(panel.getByText("Customer payment",{exact:true})).toBeVisible();await expect(panel.getByText("Already linked",{exact:true})).toHaveCount(0);await expect(panel.getByText("Outgoing",{exact:true})).toHaveCount(0);await panel.getByRole("radio").check();
 const feedbackDecision1 = answerConfirmation(page, 'dismiss');await panel.getByRole("button",{name:"Link transaction",exact:true}).click();await feedbackDecision1;
  expect(writes).toHaveLength(0);
 await panel.getByRole("radio").check();
 const feedbackDecision2 = answerConfirmation(page, 'accept');await panel.getByRole("button",{name:"Link transaction",exact:true}).click();await feedbackDecision2;
  await expect(panel.getByText("Invoice linked. Payment reconciliation has been refreshed.")).toBeVisible();expect(writes).toEqual([{groupId:"g1",invoiceIds:["d0"]}]);
});
test("invoice linking rejects a transaction taken after selection",async({page})=>{
 const {panel,writes}=await setupInvoiceLink(page,{stale:true});await panel.getByRole("button",{name:"Link manually",exact:true}).click();await panel.getByRole("radio").check();const feedbackDecision3 = answerConfirmation(page, 'accept');await panel.getByRole("button",{name:"Link transaction",exact:true}).click();await feedbackDecision3;
  await expect(panel.getByText(/This transaction is no longer available/)).toBeVisible();expect(writes).toHaveLength(0);
});
test("invoice link uncertain response blocks repeat submissions",async({page})=>{
 const {panel,writes}=await setupInvoiceLink(page,{failure:500});await panel.getByRole("button",{name:"Link manually",exact:true}).click();await panel.getByRole("radio").check();const feedbackDecision4 = answerConfirmation(page, 'accept');await panel.getByRole("button",{name:"Link transaction",exact:true}).click();await feedbackDecision4;
  await expect(panel.getByRole("button",{name:"Review result",exact:true})).toBeVisible();await expect(panel.getByRole("button",{name:"Link transaction",exact:true})).toBeDisabled();expect(writes).toHaveLength(1);
});
test("invoice linking reuses suggestions but excludes matches without the current invoice",async({page})=>{
 const {panel,writes}=await setupInvoiceLink(page,{suggestion:true});await expect(panel.getByRole("button",{name:"Link match",exact:true})).toBeVisible();await expect(panel.getByText("UNRELATED",{exact:false})).toHaveCount(0);await page.screenshot({path:`/tmp/hexora-link-${test.info().project.name}.png`});const feedbackDecision5 = answerConfirmation(page, 'accept');await panel.getByRole("button",{name:"Link match",exact:true}).click();await feedbackDecision5;
  await expect(panel.getByText("Invoice linked. Payment reconciliation has been refreshed.")).toBeVisible();expect(writes).toEqual([{groupId:"g1",invoiceIds:["d0"]}]);
});
test("invoice linking requires the banking entitlement",async({page})=>{const{panel,writes}=await setupInvoiceLink(page,{premium:false});await expect(panel.getByText(/Linking requires banking access/)).toBeVisible();await expect(panel.getByRole("button",{name:"Link manually",exact:true})).toHaveCount(0);expect(writes).toHaveLength(0);});
