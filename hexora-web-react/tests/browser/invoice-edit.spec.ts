import { autoConfirm } from './confirmation-test';
import { test, expect, type Page } from "@playwright/test";
async function setup(
  page: Page,
  opts: { conflict?: boolean; uncertain?: boolean } = {},
) {
  const writes: { path: string; body: any }[] = [];
  let doc: any = {
    _id: "i1",
    groupId: "g1",
    clientId: "c1",
    clientName: "Client One",
    invoiceNumber: "417-26",
    status: "issued",
    issueDate: "2026-12-02",
    currency: "EUR",
    updatedAt: "2026-12-02T10:00:00Z",
    paymentStatus: "unpaid",
    total: 145.2,
    totals: { subtotal: 120, taxTotal: 25.2, total: 145.2 },
    blocks: [
      {
        type: "item",
        blockId: "line1",
        description: "Pump hire",
        qty: 2,
        unitPrice: 60,
        taxRate: 21,
        discountRate: 0,
        unit: "unit",
        customReference: "preserve",
      },
    ],
  };
  let opened = false;
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api", "");
    const method = route.request().method();
    let data: unknown = {};
    if (path === "/auth/profile") data = { _id: "u1", userName: "tester" };
    else if (path === "/users/me/preferences")
      data = { locale: "en", navigationDisplayMode: "iconsOnly" };
    else if (path === "/groups/user/tester")
      data = [{ _id: "g1", name: "One" }];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: true },
      };
    else if (path === "/clients/c1")
      data = { _id: "c1", groupId: "g1", name: "Client One", isActive: true };
    else if (path === "/clients") data = [];
    else if (path === "/invoices/group/g1") data = [doc];
    else if (path === "/invoices/i1" && method === "GET") {

      data = {
        ...doc,
        ...(opts.conflict && opened
          ? { updatedAt: "2026-12-02T11:00:00Z" }
          : {}),
      };
    } else if (
      path === "/invoices/i1/issued" ||
      path === "/invoices/i1/payment"
    ) {
      const body = route.request().postDataJSON();
      writes.push({ path, body });
      if (opts.uncertain) return route.abort();
      doc = { ...doc, ...body, updatedAt: "2026-12-02T12:00:00Z" };
      data = doc;
    } else if (path.includes("/history"))
      data = { invoiceId: "i1", history: [] };
    await route.fulfill({ json: data });
  });
  await autoConfirm(page);
  await page.goto("./invoices");
  await page.getByRole("button", { name: "417-26", exact: true }).click();
  await page
    .locator(".document-drawer")
    .getByRole("button", { name: "Edit document", exact: true })
    .click();
  await expect(page.locator('.document-editor')).toBeVisible();
  if(await page.locator('.mobile-step-summary').isVisible()) await expect(page.locator('.mobile-step-summary')).toContainText('Lines');
  else await expect(page.getByRole('navigation', {name:'Edit invoice'})).toBeVisible();
  opened = true;
  return writes;
}
test("issued editor uses steps and preserves fields through confirmed updates", async ({
  page,
}, info) => {
  const writes = await setup(page);
  if(await page.locator(".mobile-step-summary").isVisible()) await page.locator(".mobile-step-summary").click();
  await expect(
    page.locator(".workflow-methods").getByRole("button", { name: "JSON", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Edit 1", exact: true }).click();
  await page
    .getByLabel("Description 1", { exact: true })
    .fill("Updated pump hire");
  await expect(
    page
      .locator(".invoice-lines-summary")
      .getByRole("button", { name: "Save", exact: true }),
  ).toBeDisabled();
  await page
    .getByLabel("Reason for change")
    .fill("Correct service description");
  await page
    .locator(".invoice-lines-summary")
    .getByRole("button", { name: "Save", exact: true })
    .click();
  await expect.poll(() => writes.length).toBe(1);
  await expect(page.getByLabel("Reason for change")).toHaveValue("");
  expect(writes[0].path).toBe("/invoices/i1/issued");
  expect(writes[0].body.blocks[0].customReference).toBe("preserve");
  expect(writes[0].body.reason).toBe("Correct service description");
  await expect(
    page.getByRole("button", { name: "Continue", exact: true }),
  ).toBeEnabled();
  await page.screenshot({
    path: `/tmp/hexora-invoice-edit-${info.project.name}.png`,
    fullPage: true,
  });
});
test("JSON changes are validated and explicitly applied before saving", async ({
  page,
}) => {
  const writes = await setup(page);
  if(await page.locator(".mobile-step-summary").isVisible()) await page.locator(".mobile-step-summary").click();
  await page.locator(".workflow-methods").getByRole("button", { name: "JSON", exact: true }).click();
  const field = page.getByLabel("Document lines JSON");
  await field.fill("{invalid");
  await page.getByRole("button", { name: "Apply to draft" }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  expect(writes).toHaveLength(0);
  await field.fill(
    JSON.stringify([
      {
        type: "item",
        description: "JSON service",
        qty: 1,
        unitPrice: 100,
        taxRate: 21,
      },
    ]),
  );
  await page.getByRole("button", { name: "Apply to draft" }).click();
  await expect(page.locator(".invoice-item-title")).toContainText(
    "JSON service",
  );
  expect(writes).toHaveLength(0);
});
test("payment update uses its separate confirmed endpoint", async ({
  page,
}) => {
  const writes = await setup(page);
  await page.getByRole("button", { name: "Partial", exact: true }).click();
  await page.getByLabel("Paid amount").fill("50");
  await page.getByRole("button", { name: "Save payment", exact: true }).click();
  await expect(page.getByText("Payment saved.", { exact: true })).toBeVisible();
  expect(writes).toEqual([
    {
      path: "/invoices/i1/payment",
      body: { paymentStatus: "partial", paidAmount: 50 },
    },
  ]);
});
test("changed issued invoice blocks writes and retains edits", async ({
  page,
}) => {
  const writes = await setup(page, { conflict: true });
  await page.getByLabel("Reason for change").fill("Correction");
  await page
    .locator(".invoice-lines-summary")
    .getByRole("button", { name: "Save", exact: true })
    .click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  expect(writes).toHaveLength(0);
  await expect(page.getByLabel("Reason for change")).toHaveValue("Correction");
});
test('uncertain payment blocks duplicate writes and can reload the server state',async({page})=>{const writes=await setup(page,{uncertain:true});await page.getByRole('button',{name:'Paid',exact:true}).click();await page.getByRole('button',{name:'Save payment',exact:true}).click();await expect(page.getByRole('button',{name:'Save payment',exact:true})).toBeDisabled();await expect(page.locator('.invoice-payment-summary').getByRole('button',{name:'Reload from server'})).toBeVisible();expect(writes).toHaveLength(1);await page.locator('.invoice-payment-summary').getByRole('button',{name:'Reload from server'}).click();await expect(page.getByText('Review the refreshed payment status.')).toBeVisible();});
