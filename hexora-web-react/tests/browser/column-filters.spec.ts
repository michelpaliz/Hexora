import { test, expect, type Page } from "@playwright/test";
async function setup(page: Page) {
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    if (!sessionStorage.getItem("hexora.react.business.u1")) sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url()),
      path = url.pathname;
    let data: unknown;
    if (path.endsWith("/auth/profile"))
      data = { _id: "u1", userName: "tester" };
    else if (path.endsWith("/users/me/preferences"))
      data = {
        locale: "en",
        themeMode: "light",
        lightThemeVariant: "blue",
        navigationDisplayMode: "iconsOnly",
      };
    else if (path.endsWith("/groups/user/tester"))
      data = [
        { _id: "g1", name: "One", features: { premiumBanking: true } },
        { _id: "g2", name: "Two" },
      ];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: path.split("/")[3],
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: true },
      };
    else if (path.includes("/invoices/group/"))
      data = [0, 1, 2].map((n) => ({
        _id: `i${n}`,
        groupId: path.split("/").pop(),
        invoiceNumber: `INV-${n}`,
        clientName: n === 0 ? "Árbol" : "Beta",
        status: n === 0 ? "draft" : "issued",
        issueDate: `2026-0${n + 1}-01`,
        currency: "EUR",
        total: n * 10,
      }));
    else return route.fulfill({ status: 404, json: {} });
    await route.fulfill({ json: data });
  });
  await page.goto("./invoices");
}
test("column menus filter, sort, clear, retain tabs and isolate business state", async ({
  page,
}) => {
  await setup(page);
  const rows = page.locator("tbody tr:not(.table-group)"),
    header = page.getByRole("button", {
      name: "Filter and sort: Client",
      exact: true,
    });
  await expect(rows).toHaveCount(3);
  await header.click();
  const dialog = page.getByRole("dialog", { name: "Filter and sort: Client" });
  await expect(dialog).toBeVisible();
  await page.screenshot({path:test.info().outputPath("column-menu.png")});
  await dialog.getByLabel("Contains", { exact: true }).fill("arbol");
  await dialog.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Árbol");
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page.getByRole("tab", { name: "Invoices", exact: true }).click();
  await expect(rows).toHaveCount(1);
  await page
    .getByRole("button", { name: "Clear column filters", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Filter and sort: Total", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Descending", exact: true })
    .click();
  await page.getByRole("dialog").getByLabel("From", { exact: true }).fill("10");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Apply", exact: true })
    .click();
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("INV-2");
  await page
    .getByRole("button", { name: "Filter and sort: Status", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Deselect all", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Apply", exact: true })
    .click();
  await expect(rows).toHaveCount(0);
  await page.getByRole("button", { name: /Filter and sort: Status/ }).click();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: /Filter and sort: Status/ }),
  ).toBeFocused();
  await page.getByLabel("Business", { exact: true }).selectOption("g2");
  await page.goto("./invoices");
  await expect(rows).toHaveCount(3);
  await expect(
    page.getByRole("button", { name: "Clear column filters", exact: true }),
  ).toHaveCount(0);
});

test("shared column filters work across directory and financial tables", async ({
  page,
}) => {
  await setup(page);
  const records = ["Alpha", "Beta"].map((name, n) => ({
    _id: `r${n}`,
    id: `r${n}`,
    groupId: "g1",
    name,
    isActive: true,
    status: "issued",
    invoiceNumber: name,
    receiptNumber: name,
    presupuestoNumber: name,
    clientName: name,
    vendorName: name,
    description: name,
    fallbackTitle: name,
    recipientId: "u1",
    isRead: false,
    issueDate: "2026-01-01",
    timestamp: "2026-01-01",
    date: "2026-01-01",
    currency: "EUR",
    total: 10,
    amount: 10,
  }));
  const paged = { page: 1, size: 50, total: 2, totalPages: 1 };
  for (const [pattern, data] of [
    ["**/api/clients?*", records],
    ["**/api/providers?*", records],
    [
      "**/api/services?*",
      { items: records, total: 2, limit: 50, skip: 0, hasMore: false },
    ],
    ["**/api/expenses?*", { ...paged, expenses: records }],
    ["**/api/receipts?*", records],
    ["**/api/presupuestos/group/g1?*", records],
    ["**/api/notifications/group/g1?*", records],
    ["**/api/statements/entries?*", { ...paged, items: records }],
    ["**/api/statements?*", {count:2,batches:records.map(row=>({...row,filename:row.name,entryCount:2}))}],
  ] as const)
    await page.route(pattern, (route) => route.fulfill({ json: data }));
  for (const destination of [
    "clients",
    "services",
    "providers",
    "expenses",
    "receipts",
    "presupuestos",
    "notifications",
    "bank",
  ]) {
    await page.goto(`./${destination}`);
    const table = page.locator("table").first();
    const rows = destination === "notifications"
      ? page.locator(".notification-row")
      : table.locator("tbody tr:not(.table-group)");
    await expect(rows).toHaveCount(2);
    if (page.viewportSize()!.width > 700 && destination !== "notifications") {
      const touch = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
      const dataRow = rows.first();
      if (touch) {
        // Tablet tables keep touch-sized controls even in compact density.
        for (const control of await table.locator("thead button, .table-action-trigger").all()) {
          expect((await control.boundingBox())!.height, `${destination} touch control`).toBeGreaterThanOrEqual(44);
        }
        expect((await dataRow.boundingBox())!.height, `${destination} touch row`).toBeGreaterThanOrEqual(44);
      } else {
        expect((await table.locator("thead tr").first().boundingBox())!.height, `${destination} header`).toBe(36);
        // Group headers have their own height; measure an actual record.
        expect((await dataRow.boundingBox())!.height, `${destination} row`).toBe(44);
        await table.evaluate(el => el.setAttribute("data-density", "compact"));
        expect((await dataRow.boundingBox())!.height, `${destination} compact row`).toBeLessThanOrEqual(41);
        await table.evaluate(el => el.setAttribute("data-density", "standard"));
      }
    }
    const header =
      destination === "notifications"
        ? page.getByRole("button", { name: "Filter and sort: Notification", exact: true })
      : destination === "bank"
        ? table.locator("th").nth(1).getByRole("button")
        : table.locator("th").first().getByRole("button");
    await header.click();
    if(destination === "services") await expect(page.getByRole("dialog")).toContainText("Loaded page only");
    await page
      .getByRole("dialog")
      .getByLabel("Contains", { exact: true })
      .fill("Alpha");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Apply", exact: true })
      .click();
    await expect(rows).toHaveCount(1);
    await page
      .getByRole("button", { name: "Clear column filters", exact: true })
      .click();
    await expect(rows).toHaveCount(2);
  }
  await page.getByRole("button", {name:"Statement history",exact:true}).click();
  await page.getByRole("button", {name:"Filter and sort: File",exact:true}).click();
  await page.getByRole("dialog").getByLabel("Contains",{exact:true}).fill("Alpha");
  await page.getByRole("dialog").getByRole("button",{name:"Apply",exact:true}).click();
  await expect(page.locator("tbody tr:not(.table-group)")).toHaveCount(1);
});

test("issued invoice header filters combine values and date ranges without including drafts", async ({ page }) => {
  await setup(page);
  const rows = page.locator("tbody tr:not(.table-group)");
  await page.getByRole("group", { name: "Status", exact: true }).getByRole("button", { name: "Issued", exact: true }).click();
  await expect(rows).toHaveCount(2);
  for (const name of ["Number", "Client", "Date", "Status", "Total"]) {
    await expect(page.getByRole("columnheader").getByRole("button", { name: `Filter and sort: ${name}`, exact: true })).toBeVisible();
  }
  await page.getByRole("button", { name: "Filter and sort: Number", exact: true }).click();
  let dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Deselect all", exact: true }).click();
  await dialog.getByRole("checkbox", { name: "INV-1", exact: true }).check();
  await dialog.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("INV-1");
  await page.getByRole("button", { name: "Filter and sort: Date", exact: true }).click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("From", { exact: true }).fill("2026-03-01");
  await dialog.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(rows).toHaveCount(0);
  await page.getByRole("button", { name: "Clear column filters", exact: true }).click();
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: "INV-0" })).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Status", exact: true }).getByRole("button", { name: "Issued", exact: true })).toHaveAttribute("aria-pressed", "true");
});
