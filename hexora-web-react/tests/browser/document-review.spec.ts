import { autoConfirm, stopAutoConfirm, answerConfirmation } from './confirmation-test';
import { test, expect, type Page } from "@playwright/test";
const runtimeErrors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const errors: string[] = [];
  runtimeErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(({ page }) => {
  expect(runtimeErrors.get(page) || [], "No uncaught browser errors during document review").toEqual([]);
});
function fixturePdf(description = "Original document") {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R 5 0 R 7 0 R] /Count 3 >>",
  ];
  for (let i = 0; i < 3; i++) {
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> >> /Contents ${4 + i * 2} 0 R >>`,
    );
    const stream = `BT /F1 24 Tf 72 700 Td (${description} page ${i + 1}) Tj ET`;
    objects.push(
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    );
  }
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  let body = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((value, i) => {
    offsets.push(body.length);
    body += `${i + 1} 0 obj\n${value}\nendobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((n) => {
    body += `${String(n).padStart(10, "0")} 00000 n \n`;
  });
  return (
    body +
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  );
}

async function setup(
  page: Page,
  kind: "invoice" | "receipt" | "quotation" = "invoice",
  create = false,
) {
  const path =
    kind === "invoice"
      ? "invoices"
      : kind === "receipt"
        ? "receipts"
        : "presupuestos";
  const number =
    kind === "invoice"
      ? "invoiceNumber"
      : kind === "receipt"
        ? "receiptNumber"
        : "presupuestoNumber";
  const writes: any[] = [];
  const reads: string[] = [];
  let doc: any = {
    _id: "d1",
    groupId: "g1",
    clientId: "c1",
    clientName: "Client One",
    [number]: "417-26",
    status: "draft",
    issueDate: "2026-12-02",
    currency: "EUR",
    updatedAt: "2026-12-02T10:00:00Z",
    total: kind === "receipt" ? 120 : 145.2,
    totals: {
      subtotal: 120,
      taxTotal: kind === "receipt" ? 0 : 25.2,
      total: kind === "receipt" ? 120 : 145.2,
    },
    [kind === "receipt" ? "lines" : "blocks"]: [
      {
        type: "item",
        blockId: "line1",
        description: "Maintenance",
        conceptItems: ["Maintenance"],
        quantity: 2,
        qty: 2,
        unitPrice: 60,
        taxRate: 21,
        discountRate: 0,
        unit: "unit",
      },
    ],
  };
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const endpoint = new URL(route.request().url()).pathname.replace(
      "/api",
      "",
    );
    const method = route.request().method();
    let data: unknown = {};
    if (endpoint === "/auth/profile") data = { _id: "u1", userName: "tester" };
    else if (endpoint === "/users/me/preferences")
      data = { locale: "en", navigationDisplayMode: "iconsOnly" };
    else if (endpoint === "/groups/user/tester")
      data = [{ _id: "g1", name: "One" }];
    else if (endpoint.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: true },
      };
    else if (endpoint === "/clients/c1")
      data = { _id: "c1", groupId: "g1", name: "Client One", isActive: true };
    else if (endpoint === "/clients") data = [{ _id: "c1", groupId: "g1", name: "Client One", isActive: true }];
    else if (
      endpoint === `/${path}/group/g1` ||
      (kind === "receipt" && endpoint === "/receipts")
    )
      data = [doc];
    else if (endpoint === `/${path}/d1` && method === "GET") data = doc;
    else if (
      (endpoint === `/${path}` && method === "POST") ||
      endpoint === `/${path}/d1/draft` ||
      (endpoint === `/${path}/d1` && method === "PATCH")
    ) {
      writes.push(route.request().postDataJSON());
      doc = {
        ...doc,
        ...route.request().postDataJSON(),
        updatedAt: "2026-12-02T12:00:00Z",
      };
      data = doc;
    } else if (endpoint.includes("/pdf")) {
      reads.push(endpoint);
      return route.fulfill({
        contentType: "application/pdf",
        body: fixturePdf(String(doc.blocks?.[0]?.description || "Original document")),
      });
    } else if (endpoint.includes("/history"))
      data = {
        invoiceId: "d1",
        receiptId: "d1",
        presupuestoId: "d1",
        history: [],
      };
    await route.fulfill({ json: data });
  });
  await autoConfirm(page);
  if (create) { await page.goto("./createInvoice"); return {writes, reads}; }
  await page.goto("./" + (kind === "receipt" ? "receipts" : path));
  if (kind === "invoice") await page.getByRole("button", { name: "Drafts", exact: true }).click();
  await page
    .getByRole("button", {
      name: kind === "receipt" ? "417-26 Client One" : "417-26",
      exact: true,
    })
    .click();
  await page
    .locator(".document-drawer")
    .getByRole("button", { name: "Edit document", exact: true })
    .click();
  return { writes, reads };
}
for (const kind of ["invoice", "receipt", "quotation"] as const) {
  test(`${kind}: shared review, responsive PDF and direct editing preserve document`, async ({
    page,
  }, info) => {
    const { writes, reads } = await setup(page, kind);
    const editor = page.locator(".document-editor");
    await editor.locator(".document-footer").getByRole("button", { name: "Continue", exact: true }).click();
    const review = editor.locator(".document-review-layout");
    await expect(review.locator(".review-info-grid")).toContainText("Dec");
    await expect(review.locator(".review-concept strong")).toHaveText(
      "Maintenance",
    );
    await expect(review.locator(".review-concept p")).toHaveCount(0);
    if ((await review.boundingBox())!.width < 960) {
      await expect(
        review.getByRole("tab", { name: "PDF view", exact: true }),
      ).toBeVisible();
      await review.getByRole("tab", { name: "PDF view", exact: true }).click();
      await expect(review.locator(".review-summary")).toBeHidden();
    } else {
      await expect(
        review.getByRole("tab", { name: "PDF view", exact: true }),
      ).toBeHidden();
      const left = await review.locator(".review-summary").boundingBox(),
        right = await review.locator(".review-preview").boundingBox();
      expect(right!.x).toBeGreaterThan(left!.x + left!.width);
    }
    await expect(
      review.locator(".hexora-pdf-page canvas").first(),
    ).toBeVisible();
    expect(reads).toContain(
      `/${kind === "quotation" ? "presupuestos" : kind === "receipt" ? "receipts" : "invoices"}/d1/pdf/preview`,
    );
    expect(writes).toHaveLength(0);
    await expect(review.locator(".pdf-preview-title")).toContainText("PDF preview");
    await expect(review.locator(".pdf-preview-draft")).toHaveText("Draft");
    const compactPdf = (await review.locator('.hexora-pdf').boundingBox())!.width <= 620;
    if(compactPdf) await review.locator('.hexora-pdf-overflow > summary').click();
    await expect(review.getByRole("button", { name: "Refresh PDF", exact: true })).toBeVisible();
    if(compactPdf) await review.locator('.hexora-pdf-overflow > summary').click();
    await expect.poll(() => review.locator(".hexora-pdf-scroll").evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await review.getByRole("button", { name: "Expand preview", exact: true }).click();
    await expect(page.locator(".hexora-pdf:popover-open .hexora-pdf-toolbar")).toBeVisible();
    await page.getByRole("button", { name: "Restore preview", exact: true }).click();
    await expect(page.locator(".hexora-pdf:popover-open")).toHaveCount(0);
    expect(writes).toHaveLength(0);
    await page.screenshot({
      path: `/tmp/hexora-review-${kind}-${info.project.name}.png`,
      fullPage: true,
    });
    if ((await review.boundingBox())!.width < 960)
      await review.getByRole("tab", { name: "Summary", exact: true }).click();
    await review
      .getByRole("button", { name: "Edit lines", exact: true })
      .click();
    await expect(review).toHaveCount(0);
    expect(writes).toHaveLength(0);
  });
}
test("dirty invoice hides stale PDF and requires explicit save before preview", async ({
  page,
}) => {
  const { writes, reads } = await setup(page);
  await page.getByRole("button", { name: "Edit 1", exact: true }).click();
  await page
    .getByLabel("Description 1", { exact: true })
    .fill("Updated service");
  await page.locator('.document-footer').getByRole('button',{name:'Continue',exact:true}).click();
  const review = page.locator(".document-review-layout");
  await expect(review).toBeVisible();
  if (await review.getByRole("tab", { name: "PDF view", exact: true }).isVisible())
    await review.getByRole("tab", { name: "PDF view", exact: true }).click();
  await expect(review.locator(".hexora-pdf-page canvas").first()).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(reads).toHaveLength(1);
  expect(writes[0].blocks[0].description).toBe("Updated service");
});

test("review responds to editor width inside a wide desktop workspace", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "desktop",
    "Desktop container-width regression",
  );
  const { writes } = await setup(page);
  await page.locator('.document-footer').getByRole('button',{name:'Continue',exact:true}).click();
  const review = page.locator(".document-review-layout");
  await expect(
    review.getByRole("tab", { name: "PDF view", exact: true }),
  ).toBeHidden();
  await review.evaluate((element) => {
    element.style.width = "650px";
    element.style.maxWidth = "100%";
  });
  await expect(
    review.getByRole("tab", { name: "PDF view", exact: true }),
  ).toBeVisible();
  await review.getByRole("tab", { name: "PDF view", exact: true }).click();
  await expect(review.locator(".hexora-pdf-page canvas").first()).toBeVisible();
  await review.getByRole("button", {name: "Zoom in", exact:true}).click();
  const zoom = await review.locator(".hexora-pdf-toolbar > span").last().textContent();
  const viewer = await review.locator(".hexora-pdf").elementHandle();
  await review.getByRole("tab", { name: "Summary", exact: true }).click();
  await review.getByRole("tab", { name: "PDF view", exact: true }).click();
  expect(await viewer!.evaluate((element) => element.isConnected)).toBe(true);
  await expect(review.locator(".hexora-pdf-toolbar > span").last()).toHaveText(zoom!);
  expect(writes).toHaveLength(0);
});


test('unchanged saved draft has no redundant save action or write', async ({page}) => {
 const {writes} = await setup(page);
 const editor=page.locator('.document-editor');
 await editor.locator('.document-footer').getByRole('button',{name:'Continue',exact:true}).click();
 await expect(editor.locator('.review-save-state')).toHaveText('Draft saved');
 await expect(editor.locator('.document-review-footer').getByRole('button',{name:'Save draft',exact:true})).toHaveCount(0);
 expect(writes).toHaveLength(0);
});

for(const kind of ['invoice','receipt','quotation'] as const) test(`mobile ${kind} retains edits across workspaces and resized keyboard area`,async({page})=>{
 await page.setViewportSize({width:390,height:800});
 const {writes}=await setup(page,kind);
 if(kind==='invoice') {await page.getByRole('button',{name:'Edit 1',exact:true}).click(); await page.getByLabel('Description 1',{exact:true}).fill('Retained mobile edit');}
 await page.locator('.tab-history summary').click();
 const rows=page.locator('.workspace-switcher-row');
 const activeIndex=await rows.evaluateAll(items=>items.findIndex(row=>row.querySelector('[aria-current="page"]')));
 await rows.getByRole('button',{name:'Home',exact:true}).click();
 await page.locator('.tab-history summary').click(); await rows.nth(activeIndex).locator('button').first().click();
 if(kind==='invoice') {await page.getByRole('button',{name:'Edit 1',exact:true}).click();await expect(page.getByLabel('Description 1',{exact:true})).toHaveValue('Retained mobile edit');}
 await page.setViewportSize({width:390,height:480});
 await expect(page.locator('.document-footer')).toBeVisible();
 const footer=await page.locator('.document-footer').boundingBox();expect(footer!.y+footer!.height).toBeLessThanOrEqual(480);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(writes).toHaveLength(0);
 await page.screenshot({path:test.info().outputPath('mobile-editor.png')});
});

test('invoice session saves once, survives five round trips, restores saved values and refreshes only changed PDF', async ({page}, info) => {
  const {writes, reads} = await setup(page, 'invoice', true);
  stopAutoConfirm(page);
  const mutations: string[] = [];
  page.on('request', r => {if (['POST','PATCH','DELETE'].includes(r.method()) && r.url().includes('/invoices')) mutations.push(new URL(r.url()).pathname);});
  const editor = page.locator('.document-editor');
  await editor.getByLabel('Client', {exact:true}).selectOption('c1');
  await editor.getByRole('button',{name:'Continue',exact:true}).click();
  await editor.getByRole('button',{name:'Continue',exact:true}).click();
  if(await editor.locator('.mobile-step-summary').isVisible()) await editor.locator('.mobile-step-summary').click();
  await editor.getByRole('button',{name:'Manual',exact:true}).click();
  if(await editor.locator('.mobile-step-summary[aria-expanded="true"]').isVisible()) await editor.locator('.mobile-step-summary').click();
  await editor.getByLabel('Description 1',{exact:true}).fill('Maintenance');
  await editor.getByLabel('Unit price 1',{exact:true}).fill('60');
  await editor.getByRole('button',{name:'Continue',exact:true}).click();
  await answerConfirmation(page, 'accept', 'will not be issued or sent');
  await expect(editor.locator('.document-review-layout')).toBeVisible();
  await expect(editor.locator('.review-save-state')).toHaveText('Draft saved');
  await expect(editor.getByRole('button',{name:'Issue invoice',exact:true})).toBeEnabled();
  await expect.poll(()=>reads.length).toBe(1);
  for(let i=0;i<5;i++) {
    await editor.getByRole('button',{name:'Previous',exact:true}).click();
    await editor.getByRole('button',{name:'Continue',exact:true}).click();
    await expect(editor.locator('.document-review-layout')).toBeVisible();
  }
  expect(writes).toHaveLength(1);
  expect(reads).toHaveLength(1);
  await editor.getByRole('button',{name:'Previous',exact:true}).click();
  await editor.getByRole('button',{name:'Edit 1',exact:true}).click();
  await editor.getByLabel('Description 1',{exact:true}).fill('Changed maintenance');
  await expect(editor.locator('.document-footer .review-save-state')).toHaveText('Unsaved changes');
  await editor.getByLabel('Description 1',{exact:true}).fill('Maintenance');
  await expect(editor.locator('.document-footer .review-save-state')).toHaveText('Draft saved');
  await editor.getByLabel('Description 1',{exact:true}).fill('Changed maintenance');
  await editor.getByRole('button',{name:'Continue',exact:true}).dblclick();
  await expect(editor.locator('.document-review-layout')).toBeVisible();
  await expect(editor.locator('.review-concept strong')).toHaveText('Changed maintenance');
  expect(writes).toHaveLength(2);
  await expect.poll(()=>reads.length).toBe(2);
  expect(mutations).toEqual(['/api/invoices','/api/invoices/d1/draft']);
  await expect(page.locator('dialog.confirmation-dialog')).toHaveCount(0);
  for (const width of [320,360,375,390,414,430]) {
    await page.setViewportSize({width,height:800});
    await editor.getByRole('tab',{name:'PDF view',exact:true}).click();
    await expect(editor.locator('.hexora-pdf-page canvas').first()).toBeVisible();
    const toolbar = editor.locator('.hexora-pdf-toolbar');
    expect(await toolbar.evaluate(el=>el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    expect((await toolbar.boundingBox())!.height).toBeLessThan(55);
    const pdfBox=(await editor.locator('.hexora-pdf').boundingBox())!;
    const footerBox=(await editor.locator('.document-review-footer').boundingBox())!;
    expect(pdfBox.y+pdfBox.height).toBeLessThanOrEqual(footerBox.y+1);
    if(width===320 || width===390) await page.screenshot({path:info.outputPath(`invoice-pdf-${width}.png`)});
    expect(await editor.evaluate(el=>el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await editor.getByRole('tab',{name:'Summary',exact:true}).click();
    await expect(editor.locator('.review-save-state')).toHaveText('Draft saved');
    if(width === 320 || width === 390) await page.screenshot({path:info.outputPath(`invoice-review-${width}.png`)});
  }
  expect(writes).toHaveLength(2); expect(reads).toHaveLength(2);
});

test('save failure preserves input; known rejection retries same draft; ambiguous write stays locked', async ({page}) => {
  const {writes} = await setup(page);
  stopAutoConfirm(page);
  const editor=page.locator('.document-editor');
  await editor.getByRole('button',{name:'Edit 1',exact:true}).click();
  await editor.getByLabel('Description 1',{exact:true}).fill('Keep this edit');
  await page.route('**/api/invoices/d1/draft', route=>route.fulfill({status:422,json:{message:'Rejected fixture'}}));
  await editor.getByRole('button',{name:'Continue',exact:true}).click();
  await expect(editor.locator('.document-footer .review-save-state')).toHaveText('Save failed');
  await expect(editor.getByLabel('Description 1',{exact:true})).toHaveValue('Keep this edit');
  await page.unroute('**/api/invoices/d1/draft');
  await editor.getByRole('button',{name:'Continue',exact:true}).click();
  await expect(editor.locator('.review-save-state')).toHaveText('Draft saved');
  expect(writes).toHaveLength(1);
  await editor.getByRole('button',{name:'Previous',exact:true}).click();
  await editor.getByRole('button',{name:'Edit 1',exact:true}).click();
  await editor.getByLabel('Description 1',{exact:true}).fill('Uncertain edit');
  await page.route('**/api/invoices/d1/draft', route=>route.abort());
  await editor.getByRole('button',{name:'Continue',exact:true}).click();
  await expect(editor.locator('.document-footer .review-save-state')).toHaveText('Save failed');
  await expect(editor.getByLabel('Description 1',{exact:true})).toHaveValue('Uncertain edit');
  await expect(editor.getByRole('button',{name:'Continue',exact:true})).toBeDisabled();
});

test('first-save confirmation is centered, scroll-safe and cancellable at 320 and 360px', async ({page},info) => {
  await setup(page,'invoice',true); stopAutoConfirm(page);
  const editor=page.locator('.document-editor');
  await editor.getByLabel('Client',{exact:true}).selectOption('c1');
  await editor.getByRole('button',{name:'Continue',exact:true}).click();
  await editor.getByRole('button',{name:'Continue',exact:true}).click();
  if(await editor.locator('.mobile-step-summary').isVisible()) await editor.locator('.mobile-step-summary').click();
  await editor.getByRole('button',{name:'Manual',exact:true}).click();
  if(await editor.locator('.mobile-step-summary[aria-expanded="true"]').isVisible()) await editor.locator('.mobile-step-summary').click();
  await editor.getByLabel('Description 1',{exact:true}).fill('Service');
  for(const width of [320,360]) {
    await page.setViewportSize({width,height:640});
    await editor.getByRole('button',{name:'Continue',exact:true}).click();
    const modal=page.locator('dialog.confirmation-dialog');
    await expect(modal).toBeVisible();
    await expect.poll(async()=>{const r=(await modal.boundingBox())!;return Math.abs(r.x+r.width/2-width/2);}).toBeLessThan(2);
    await expect.poll(async()=>{const r=(await modal.boundingBox())!;return Math.abs(r.y+r.height/2-320);}).toBeLessThan(2);
    expect(await modal.evaluate(el=>el.scrollWidth <= el.clientWidth+1)).toBe(true);
    expect(await page.evaluate(()=>document.body.style.overflow)).toBe('hidden');
    await modal.evaluate(async el => { await Promise.all(el.getAnimations().map(animation => animation.finished.catch(() => {}))); });
    await page.screenshot({path:info.outputPath(`confirmation-${width}.png`)});
    await answerConfirmation(page,'dismiss');
    await expect(editor.getByRole('button',{name:'Continue',exact:true})).toBeFocused();
  }
});

test('an older delayed PDF cannot replace a newer saved revision', async ({page}) => {
 await setup(page); stopAutoConfirm(page);
 const editor=page.locator('.document-editor');
 let release!:()=>void; const hold=new Promise<void>(resolve=>{release=resolve;}); let requests=0;
 await page.route('**/api/invoices/d1/pdf/preview',async route=>{
  const revision=++requests;
  if(revision===1)await hold;
  await route.fulfill({contentType:'application/pdf',body:fixturePdf(revision===1?'Old revision':'Newest revision')}).catch(()=>{});
 });
 await editor.getByRole('button',{name:'Continue',exact:true}).click();
 await expect.poll(()=>requests).toBe(1);
 await editor.getByRole('button',{name:'Previous',exact:true}).click();
 await editor.getByRole('button',{name:'Edit 1',exact:true}).click();
 await editor.getByLabel('Description 1',{exact:true}).fill('Newest revision');
 await editor.getByRole('button',{name:'Continue',exact:true}).click();
 const review=editor.locator('.document-review-layout');await expect(review).toBeVisible();
 if(await review.getByRole('tab',{name:'PDF view',exact:true}).isVisible())await review.getByRole('tab',{name:'PDF view',exact:true}).click();
 await expect(review.locator('.hexora-pdf-text').first()).toContainText('Newest revision');
 release();
 await expect(review.locator('.hexora-pdf-text').first()).toContainText('Newest revision');
 expect(requests).toBe(2);
});
