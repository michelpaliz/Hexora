import { test, expect, type Page } from "@playwright/test";

async function setup(page: Page, mode: "success" | "failure" | "uncertain" | "conflict" | "reader" = "success") {
  let posts = 0, reads = 0;
  let doc = { _id: "i1", groupId: "g1", clientId: "c1", clientName: "Garden Client", status: "draft", invoiceNumber: "", issueDate: "2026-12-01", currency: "EUR", subtotal: 100, taxTotal: 21, total: 121, updatedAt: "2026-12-01", blocks: [{ type: "item", blockId: "l1", description: "Garden service", qty: 1, unitPrice: 100, taxRate: 21, unit: "unit" }] };
  await page.addInitScript(() => {
    sessionStorage.setItem("hexora.react.session", JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }));
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/auth/profile") return route.fulfill({ json: { _id: "u1", userName: "tester" } });
    if (path === "/api/users/me/preferences") return route.fulfill({ json: { locale: "es", navigationDisplayMode: "iconsOnly" } });
    if (path === "/api/groups/user/tester") return route.fulfill({ json: [{ _id: "g1", name: "Garden" }] });
    if (path.endsWith("/permissions")) return route.fulfill({ json: { groupId: "g1", currentUserRole: mode === "reader" ? "worker" : "owner", permissions: { canViewAllData: true, canManageBilling: mode !== "reader" } } });
    if (path === "/api/invoices/group/g1") return route.fulfill({ json: [doc, { ...doc, _id: "i2", clientName: "Second Client" }] });
    if (path === "/api/invoices/i1/issue") {
      posts++;
      if (mode === "uncertain") return route.abort("failed");
      if (mode === "failure") return route.fulfill({ status: 422, json: { message: "Missing billing data" } });
      await new Promise(resolve => setTimeout(resolve, 150));
      doc = { ...doc, status: "issued", invoiceNumber: "001-26" };
      return route.fulfill({ json: doc });
    }
    if (path === "/api/invoices/i1/draft" && route.request().method() === "PATCH") {
      doc = { ...doc, ...route.request().postDataJSON(), updatedAt: "2026-12-02" };
      return route.fulfill({ json: doc });
    }
    if (path === "/api/invoices/i1") {
      reads++;
      return route.fulfill({ json: reads > 1 ? { ...doc, updatedAt: "2026-12-02", ...(mode === "conflict" ? { notes: "Another user changed this invoice" } : {}) } : doc });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  await page.goto("./invoices");
  await page.getByRole("button", { name: "Borradores", exact: true }).click();
  await pick(page, "Garden Client");
  return () => posts;
}
/** Table layouts select with ⌘-click; narrow document lists use the row checkbox. */
async function pick(page: Page, client: string) {
  const list = page.locator(".document-list");
  await expect(list.or(page.locator(".invoice-body table"))).toBeVisible();
  if (await list.isVisible()) await list.locator(".document-list-row").filter({ hasText: client }).getByRole("checkbox").check();
  else await page.getByRole("cell", { name: client, exact: true }).click({ modifiers: ["Meta"] });
}
test("selected draft issues once after confirmation and refreshes the register", async ({ page }) => {
  const posts = await setup(page);
  await page.getByRole("button", { name: "Emitir factura", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Garden Client");
  expect(posts()).toBe(0);
  await dialog.getByRole("button", { name: "Emitir factura", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator("tbody tr, .document-list-row").filter({ hasText: "Garden Client" })).toHaveCount(0);
  expect(posts()).toBe(1);
});
test("cancellation and multiple selection cannot issue invoices", async ({ page }) => {
  const posts = await setup(page);
  await page.getByRole("button", { name: "Emitir factura", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar", exact: true }).click();
  await pick(page, "Second Client");
  await expect(page.getByRole("button", { name: "Emitir factura", exact: true })).toBeDisabled();
  expect(posts()).toBe(0);
});
for (const mode of ["failure", "uncertain", "conflict"] as const) test(`${mode} retains draft and prevents duplicate submission`, async ({ page }) => {
  const posts = await setup(page, mode);
  await page.getByRole("button", { name: "Emitir factura", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Emitir factura", exact: true }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Emitir factura", exact: true })).toBeDisabled();
  expect(posts()).toBe(mode === "conflict" ? 0 : 1);
  await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(page.locator("tbody tr, .document-list-row").filter({ hasText: "Garden Client" })).toBeVisible();
  if (mode === "uncertain") await expect(page.getByRole("button", { name: "Emitir factura", exact: true })).toBeDisabled();
});
test("read-only users cannot issue selected drafts", async ({ page }) => {
  const posts = await setup(page, "reader");
  await expect(page.getByRole("button", { name: "Emitir factura", exact: true })).toHaveCount(0);
  expect(posts()).toBe(0);
});

test("unsaved editor changes offer review and are preserved when reopening", async ({ page }) => {
  const posts = await setup(page);
  const row = page.locator("tbody tr, .document-list-row").filter({ hasText: "Garden Client" });
  await row.getByRole("button", { name: "Más acciones: Borradores" }).click();
  await page.getByRole("menuitem", { name: "Editar factura" }).click();
  const editor = page.locator(".document-editor");
  await expect(editor).toBeVisible();
  const manual = editor.getByRole("button", { name: "Manual", exact: true });
  if (await manual.count()) await manual.first().click();
  const line = editor.locator('.invoice-line-card').first();
  if (await line.getAttribute('data-expanded') !== 'true') await line.locator('.invoice-item-title').click();
  const concept = editor.getByLabel('Concepto de trabajo 1', { exact: true });
  await concept.fill("Pending garden service edit");
  const invoicesTab = page.getByRole("tab", { name: "Facturas", exact: true });
  if (await invoicesTab.isVisible()) await invoicesTab.click();
  else {
    await page.getByLabel("Pestañas abiertas", { exact: true }).click();
    await page.getByRole("button", { name: "Facturas", exact: true }).click();
  }
  await pick(page, "Garden Client");
  await expect(page.getByText("Hay cambios sin guardar. Revisa y guarda la factura antes de emitirla.")).toBeVisible();
  const review = page.getByRole("button", { name: "Revisar y emitir", exact: true });
  await expect(review).toBeEnabled();
  await review.click();
  await expect(editor.getByLabel('Concepto de trabajo 1', { exact: true })).toHaveValue("Pending garden service edit");
  expect(posts()).toBe(0);
});


test("editor issues after read-side timestamp updates without a false conflict", async ({ page }) => {
  const posts = await setup(page);
  await page.locator("tbody tr, .document-list-row").filter({hasText:"Garden Client"}).getByRole("button", {name:"Más acciones: Borradores"}).click();
  await page.getByRole("menuitem", {name:"Editar factura"}).click();
  const editor = page.locator(".document-editor");
  await editor.getByRole("button", {name:"Continuar", exact:true}).click();
  await editor.getByRole("button", {name:"Emitir factura", exact:true}).click();
  await page.getByRole("dialog").getByRole("button", {name:"Emitir factura", exact:true}).click();
  await expect.poll(posts).toBe(1);
  await expect(editor.getByRole("button", {name:"Emitir factura", exact:true})).toHaveCount(0);
  await expect(editor.getByText("El documento ha cambiado en el servidor.", {exact:false})).toHaveCount(0);
});
