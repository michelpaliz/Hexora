import { answerConfirmation } from "./confirmation-test";
import { test, expect, type Page } from "@playwright/test";
const kinds = [
  {
    path: "invoices",
    editor: "createInvoice",
    field: "blocks",
    number: "invoiceNumber",
  },
  {
    path: "receipts",
    editor: "createReceipt",
    field: "lines",
    number: "receiptNumber",
  },
  {
    path: "presupuestos",
    editor: "createQuotation",
    field: "blocks",
    number: "presupuestoNumber",
  },
] as const;
async function setup(
  page: Page,
  allowed = true,
  ambiguous = false,
  locale = "en",
) {
  const writes: {
    path: string;
    body: Record<string, unknown>;
    method: string;
  }[] = [];
  const documents = new Map<string, Record<string, unknown>>();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url()),
      path = url.pathname.replace("/api", ""),
      method = route.request().method();
    let data: unknown;
    if (path === "/auth/profile") data = { _id: "u1", userName: "tester" };
    else if (path === "/users/me/preferences")
      data = {
        locale,
        themeMode: locale === "es" ? "dark" : "light",
        navigationDisplayMode: "iconsOnly",
      };
    else if (path === "/groups/user/tester")
      data = [
        { _id: "g1", name: "One" },
        { _id: "g2", name: "Two" },
      ];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: path.split("/")[2],
        currentUserRole: allowed ? "owner" : "member",
        permissions: { canViewAllData: true, canManageBilling: allowed },
      };
    else if (path === "/clients/c1")
      data = {
        _id: "c1",
        groupId: "g1",
        name: "Client One",
        isActive: true,
        billing: { taxId: "B12345678" },
      };
    else if (path === "/clients")
      data = [
        {
          _id: "c1",
          groupId: url.searchParams.get("groupId"),
          name: "Client One",
          isActive: true,
        },
      ];
    else {
      const kind = kinds.find((k) => path.startsWith(`/${k.path}`));
      if (!kind)
        return route.fulfill({
          status: 404,
          json: { message: "Unexpected fixture endpoint" },
        });
      const parts = path.split("/").filter(Boolean);
      if (method !== "GET") {
        const body = route.request().postDataJSON() || {};
        writes.push({ path, body, method });
        if (ambiguous)
          return route.fulfill({
            status: 500,
            json: { message: "Simulated ambiguous failure" },
          });
        const old = documents.get(kind.path) || {};
        if (parts.length === 1)
          data = {
            ...body,
            _id: "d1",
            currency: "EUR",
            clientName: "Client One",
            status: "draft",
            total: kind.path === "receipts" ? 120 : 145.2,
            totals: {
              subtotal: 120,
              taxTotal: kind.path === "receipts" ? 0 : 25.2,
              total: kind.path === "receipts" ? 120 : 145.2,
            },
          };
        else if (parts.at(-1) === "issue")
          data = { ...old, status: "issued", [kind.number]: "001-26" };
        else data = { ...old, ...body };
        documents.set(kind.path, data as Record<string, unknown>);
      } else if (parts.length === 1 || parts[1] === "group")
        data = documents.has(kind.path) ? [documents.get(kind.path)] : [];
      else data = documents.get(kind.path);
    }
    await route.fulfill({ json: data });
  });
  return { writes, documents, errors };
}

async function openLines(page: Page) {
  const editor = page.locator(".document-editor");
  await page.goto("./createInvoice");
  await editor.getByLabel("Client", { exact: true }).selectOption("c1");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  const summary = page.locator('.mobile-step-summary');
  if(await summary.isVisible() && await summary.getAttribute('aria-expanded') === 'false') await summary.click();
  await editor.getByRole("button", { name: "Manual", exact: true }).first().click();
  if(await summary.isVisible()) await summary.click();
  return editor;
}
test('compact editor preserves fields, one active concept, totals and a single note/footer',async({page},info)=>{
 const {writes,errors}=await setup(page);
 const editor=await openLines(page);
 const first=editor.locator('.invoice-line-card').first();
 await expect(editor.locator('.invoice-line-toolbar').getByLabel('Structure',{exact:true})).toBeVisible();
 await editor.getByLabel('Description 1',{exact:true}).fill('Detail without a work concept');
 await expect(first.locator('.invoice-item-title strong')).toHaveText('Detail without a work concept');
 await expect(editor.getByLabel('Work concept 1',{exact:true})).toHaveValue('');
 await editor.getByLabel('Quantity 1',{exact:true}).fill('2');
 await editor.getByLabel('Unit price 1',{exact:true}).fill('60');
 await editor.getByLabel('Discount (%) 1',{exact:true}).fill('10');
 await expect(editor.locator('.document-footer')).toContainText('130.68');
 await expect(first.locator('.invoice-organization')).not.toHaveAttribute('open','');
 await first.locator('.invoice-organization summary').click();
 await editor.getByLabel('Property / unit 1',{exact:true}).fill('B30');
 await editor.getByLabel('Service date 1',{exact:true}).fill('2026-12-04');
 await first.locator('.invoice-organization summary').click();
 await expect(first.locator('.invoice-organization summary')).toContainText('B30');
 await editor.getByRole('button',{name:'Item',exact:true}).click();
 await expect(editor.locator('.invoice-line-card[data-expanded="true"]')).toHaveCount(1);
 await editor.getByLabel('Work concept 2',{exact:true}).fill('Second concept');
 await editor.getByLabel('Description 2',{exact:true}).fill('Retained second detail');
 await first.locator('.invoice-item-title').click();
 await expect(editor.getByLabel('Description 1',{exact:true})).toHaveValue('Detail without a work concept');
 await expect(editor.getByLabel('Work concept 1',{exact:true})).toHaveValue('');
 await expect(editor.locator('.invoice-line-card[data-expanded="true"]')).toHaveCount(1);
 await expect(editor.locator('.document-note')).toHaveCount(1);
 await editor.locator('.document-note summary').click();
 await editor.getByLabel('Document note',{exact:true}).fill('Visible customer note\nSecond line');
 await editor.locator('.document-note summary').click();
 await expect(editor.locator('.document-note summary')).toContainText('Visible customer note');
 await expect(editor.locator('.invoice-lines-summary')).toHaveCount(0);
 await expect(editor.locator('.document-save-status')).toHaveCount(1);
 if(info.project.name==='desktop') {
  expect((await first.boundingBox())!.height).toBeLessThan(310);
  expect((await editor.locator('.invoice-line-card').nth(1).boundingBox())!.height).toBeLessThanOrEqual(54);
 }
 const pending=answerConfirmation(page,'accept');
 await editor.getByRole('button',{name:'Save draft',exact:true}).click();await pending;
 await expect(editor.locator('.document-save-status')).toHaveText('Draft saved');
 expect(writes).toHaveLength(1);
 expect(writes[0].body.blocks).toMatchObject([{description:'Detail without a work concept',conceptTitle:'B30',serviceDate:'2026-12-04'},{conceptItems:['Second concept'],description:'Retained second detail'}]);
 await editor.getByRole('button',{name:'Previous',exact:true}).click();
 await expect(editor.getByRole('button',{name:'Save draft',exact:true})).toBeDisabled();
 for(let n=0;n<3;n++) {
  await editor.getByRole('button',{name:'Previous',exact:true}).click();
  await editor.getByRole('button',{name:'Continue',exact:true}).click();
  await expect(editor.locator('.document-save-status')).toHaveText('Draft saved');
 }
 expect(writes).toHaveLength(1);expect(errors).toEqual([]);
});
test('responsive concepts, organisation, note and footer fit small widths and long text',async({page},info)=>{
 await setup(page);const editor=await openLines(page);
 await editor.getByLabel('Work concept 1',{exact:true}).fill('A long concept\n'.repeat(12));
 await editor.getByLabel('Description 1',{exact:true}).fill('Preserved detail');
 for(const width of [320,360,390,430,768,1440]) {
  await page.setViewportSize({width,height:850});
  await editor.getByLabel('Work concept 1',{exact:true}).scrollIntoViewIfNeeded();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const input=editor.getByLabel('Work concept 1',{exact:true});
  expect((await input.boundingBox())!.height).toBeLessThanOrEqual(181);
  await editor.locator('.document-footer').scrollIntoViewIfNeeded();
  await expect(editor.getByRole('button',{name:'Continue',exact:true})).toBeInViewport();
  await expect(editor.getByRole('button',{name:'Save draft',exact:true})).toBeInViewport();
 }
 await page.setViewportSize({width:390,height:420});
 await editor.getByLabel('Description 1',{exact:true}).focus();
 await editor.getByLabel('Description 1',{exact:true}).scrollIntoViewIfNeeded();
 await expect(editor.getByLabel('Description 1',{exact:true})).toBeInViewport();
 await page.setViewportSize({width:1440,height:900});
 await editor.getByLabel('Work concept 1',{exact:true}).fill('Compact concept');
 await editor.getByLabel('Work concept 1',{exact:true}).scrollIntoViewIfNeeded();
 await page.screenshot({path:info.outputPath('compact-editor.png')});
});
for(const kind of kinds.filter(k=>k.path!=='invoices')) test(`${kind.path} retains its document fields and single save footer`,async({page})=>{
 const {writes}=await setup(page);
 await page.goto(`./${kind.editor}`);const editor=page.locator('.document-editor');
 await editor.getByLabel('Client',{exact:true}).selectOption('c1');
 await editor.getByRole('button',{name:'Continue',exact:true}).click();
 if(kind.path==='receipts') {
  await editor.getByLabel('Date',{exact:true}).fill('2026-12-04');
  await editor.locator('.document-note summary').click();
  await editor.getByLabel('Document note',{exact:true}).fill('Receipt customer note');
 }
 await editor.getByRole('button',{name:'Continue',exact:true}).click();
 if(await editor.locator('.mobile-step-summary').isVisible()) await editor.locator('.mobile-step-summary').click();
 await editor.getByRole('button',{name:'Manual',exact:true}).first().click();
 if(await editor.locator('.mobile-step-summary[aria-expanded="true"]').isVisible()) await editor.locator('.mobile-step-summary').click();
 await editor.getByLabel('Description 1',{exact:true}).fill('Service description');
 await editor.getByLabel('Unit price 1',{exact:true}).fill('60');
 await editor.getByLabel('Quantity 1',{exact:true}).fill('2');
 if(kind.path==='receipts') {
  await editor.getByLabel('Unit 1',{exact:true}).selectOption('other');
  await editor.getByLabel('Custom unit name 1',{exact:true}).fill('visit');
 } else {
  await editor.getByLabel('Work concept 1',{exact:true}).fill('Quotation work');
  await editor.locator('.document-note summary').click();
  await editor.getByLabel('Document note',{exact:true}).fill('Quotation customer note');
 }
 await editor.getByRole('button',{name:'Add line',exact:true}).click();
 await editor.getByLabel('Description 2',{exact:true}).fill('Second service');
 await expect(editor.locator('.invoice-line-card[data-expanded="true"]')).toHaveCount(1);
 await editor.getByRole('button',{name:'Edit 1',exact:true}).click();
 await expect(editor.getByLabel('Description 1',{exact:true})).toHaveValue('Service description');
 const confirmation=answerConfirmation(page,'accept');await editor.getByRole('button',{name:'Save draft',exact:true}).click();await confirmation;
 await expect(editor.locator('.document-save-status')).toHaveText('Draft saved');
 expect(writes).toHaveLength(1);
 await editor.getByRole('button',{name:'Previous',exact:true}).click();
 await expect(editor.getByRole('button',{name:'Save draft',exact:true})).toBeDisabled();
 if(kind.path==='receipts') expect(writes[0].body.lines).toMatchObject([{description:'Service description',unit:'other',unitLabel:'visit'},{description:'Second service'}]);
 else expect(writes[0].body.blocks).toMatchObject([{description:'Service description',conceptItems:['Quotation work']},{description:'Second service'}]);
});

test('Spanish dark editor keeps compact controls and respects reduced motion',async({page},info)=>{
 await setup(page,true,false,'es');await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('./createInvoice');const editor=page.locator('.document-editor');
 await editor.getByLabel('Cliente',{exact:true}).selectOption('c1');
 for(let i=0;i<2;i++)await editor.getByRole('button',{name:'Continuar',exact:true}).click();
 if(await editor.locator('.mobile-step-summary').isVisible())await editor.locator('.mobile-step-summary').click();
 await editor.getByRole('button',{name:'Manual',exact:true}).first().click();
 if(await editor.locator('.mobile-step-summary[aria-expanded="true"]').isVisible())await editor.locator('.mobile-step-summary').click();
 await editor.locator('.invoice-item-content textarea').first().fill('Mantenimiento');
 await expect(editor.locator('.document-note summary')).toContainText('Visible en el PDF');
 expect(await editor.locator('.invoice-item-editor').first().evaluate(el=>getComputedStyle(el).animationName)).toBe('none');
 await page.setViewportSize({width:390,height:844});await editor.locator('.document-footer').scrollIntoViewIfNeeded();
 await page.screenshot({path:info.outputPath('compact-spanish-dark-mobile.png')});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
