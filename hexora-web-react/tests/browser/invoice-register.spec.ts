import { test, expect, type Page } from "@playwright/test";
async function setup(page: Page, locale: string) {
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    if (!sessionStorage.getItem("hexora.react.business.u1"))
      sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url()),
      path = url.pathname;
    let data: unknown;
    if (path.endsWith("/auth/profile"))
      data = { _id: "u1", userName: "tester" };
    else if (path.endsWith("/users/me/preferences"))
      data = {
        locale,
        themeMode: locale === "es" ? "dark" : "light",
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
        recurringSeriesId: n === 1 ? { _id: "series-1" } : null,
        clientName: n === 0 ? "Árbol" : "Beta",
        status: n === 0 ? "draft" : "issued",
        issueDate: `2026-0${n + 1}-01`,
        currency: "EUR",
        total: n * 10,
        subtotal: n * 8,
        taxTotal: n * 2,
        isLinked: n === 1,
        linkedEntriesCount: n === 1 ? 2 : 0,
        deliveryStatus: n === 1 ? "sent" : "not_sent",
        paymentStatus: n === 1 ? "unpaid" : "paid",
      }));
    else return route.fulfill({ status: 404, json: {} });
    await route.fulfill({ json: data });
  });
  await page.goto("./invoices");
}

for (const locale of ["en", "es"])
  test(`invoice register shows independent bank, sending, payment and totals: ${locale}`, async ({
    page,
  }) => {
    await setup(page, locale);
    const linked = locale === "en" ? "Linked (2)" : "Vinculada (2)";
    const row = page
      .locator("tbody tr:not(.invoice-month)")
      .filter({ hasText: "INV-1" });
    await expect(row.getByText(linked, { exact: true })).toBeVisible();
    await expect(row.locator('[data-column="paymentStatus"]')).toHaveText(
      locale === "en" ? "Unpaid" : "No pagada",
    );
    await expect(row.locator('[data-column="deliveryStatus"]')).toHaveText(
      locale === "en" ? "Sent" : "Enviada",
    );
    await expect(row.locator('[data-column="subtotal"]')).toContainText("8");
    await expect(row.locator('[data-column="taxTotal"]')).toContainText("2");
    await expect(page.locator(".invoice-month")).toHaveCount(3);
    await page
      .getByRole("button", {
        name:
          locale === "en"
            ? "Filter and sort: Bank link"
            : "Filtrar y ordenar: Vínculo bancario",
        exact: true,
      })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.route("**/api/invoices/group/g1", (route) =>
      route.fulfill({
        json: [
          {
            _id: "i1",
            groupId: "g1",
            invoiceNumber: "INV-1",
            status: "issued",
            paymentStatus: "paid",
          },
        ],
      }),
    );
    await page
      .getByRole("button", {
        name: locale === "en" ? "Refresh" : "Actualizar",
        exact: true,
      })
      .click();
    await expect(row.locator('[data-column="bankLink"]')).toHaveText(
      locale === "en" ? "Unknown" : "Sin información",
    );
    await expect(row.locator('[data-column="deliveryStatus"]')).toHaveText("—");
    await page.screenshot({
      path: test.info().outputPath("invoice-register.png"),
    });
  });

test("shared invoice density and contextual editing preserve status permissions and keyboard access", async ({
  page,
  isMobile,
}) => {
  await setup(page, "es");
  // Phones show document rows; wide layouts keep the table.
  const row = page
    .locator(isMobile ? ".document-list-row" : "tbody tr:not(.invoice-month)")
    .filter({ hasText: "INV-1" });
  await expect(row).toBeVisible();
  if (!isMobile) {
    const height = await row.evaluate(
      (el) => el.getBoundingClientRect().height,
    );
    expect(height).toBeGreaterThanOrEqual(43);
    expect(height).toBeLessThanOrEqual(45);
    const month = await page
      .locator(".invoice-month")
      .first()
      .evaluate((el) => el.getBoundingClientRect().height);
    expect(month).toBeGreaterThanOrEqual(28);
    expect(month).toBeLessThanOrEqual(32);
    await page
      .locator("table.data-table")
      .evaluate((el) => el.setAttribute("data-density", "compact"));
    expect(
      await row.evaluate((el) => el.getBoundingClientRect().height),
    ).toBeLessThanOrEqual(41);
    await page
      .locator("table.data-table")
      .evaluate((el) => el.setAttribute("data-density", "standard"));
  }
  await expect(row.locator(isMobile ? ".document-list-actions button" : '[data-column="actions"] button')).toHaveCount(1);
  await expect(row.locator(isMobile ? ".document-list-amount" : '[data-column="total"]')).toHaveCSS(
    "text-align",
    isMobile ? "end" : "right",
  );
  const trigger = row.getByRole("button", { name: "Más acciones: INV-1" });
  if (isMobile)
    expect((await trigger.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await trigger.click();
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem").first()).toHaveText("Editar factura");
  await expect(menu.getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(menu.getByRole("menuitem").last()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.screenshot({
    path: `/tmp/hexora-compact-invoices-${test.info().project.name}.png`,
  });
  await menu.getByRole("menuitem", { name: "Editar factura" }).click();
  await expect(page).toHaveURL(/createInvoice/);
});

test("invoice contextual editing is absent without billing permission and for void records", async ({
  page,
}) => {
  await setup(page, "en");
  await page.route("**/permissions", (route) =>
    route.fulfill({
      json: {
        groupId: "g1",
        currentUserRole: "member",
        permissions: { canViewAllData: true, canManageBilling: false },
      },
    }),
  );
  await page.reload();
  await page.getByRole("button", { name: "More actions: INV-1" }).click();
  await expect(
    page.getByRole("menuitem", { name: "Edit invoice" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("menuitem", { name: "View details and actions" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.route("**/permissions", (route) =>
    route.fulfill({
      json: {
        groupId: "g1",
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: true },
      },
    }),
  );
  await page.route("**/invoices/group/g1", (route) =>
    route.fulfill({
      json: [
        {
          _id: "void1",
          groupId: "g1",
          invoiceNumber: "VOID-1",
          status: "void",
          currency: "EUR",
          total: 300,
        },
      ],
    }),
  );
  await page.reload();
  await page.getByRole("button", { name: "More actions: VOID-1" }).click();
  await expect(
    page.getByRole("menuitem", { name: "Edit invoice" }),
  ).toHaveCount(0);
  await page
    .getByRole("menuitem", { name: "View details and actions" })
    .click();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Document details" }),
  ).toBeVisible();
});

for (const locale of ["en", "es"])
  test(`invoice modifier selection follows visible order and clears hidden rows: ${locale}`, async ({
    page,
  }) => {
    await setup(page, locale);
    const rows = page.locator("tbody tr[aria-selected]");
    const selected = page.locator('tbody tr[aria-selected="true"]');
    const number = (id: number) =>
      rows.filter({ hasText: `INV-${id}` }).locator(".row-link");
    await number(2).dispatchEvent("click", { ctrlKey: true });
    await expect(selected).toHaveCount(1);
    await number(0).click({ modifiers: ["Shift"] });
    await expect(selected).toHaveCount(3);
    await expect(
      page.getByRole("region", {
        name: locale === "es" ? "Detalle del documento" : "Document details",
      }),
    ).toHaveCount(0);
    await number(1).click({ modifiers: ["Shift"] });
    await expect(selected).toHaveCount(2);
    await number(1).dispatchEvent("click", { ctrlKey: true });
    await expect(selected).toHaveCount(1);
    await number(0).click({ modifiers: ["Meta"] });
    await expect(selected).toHaveCount(2);
    await number(1).dispatchEvent("click", { ctrlKey: true, shiftKey: true });
    await expect(selected).toHaveCount(3);
    await page
      .getByRole("button", {
        name: locale === "es" ? "Limpiar selección" : "Clear selection",
        exact: true,
      })
      .click();
    await expect(selected).toHaveCount(0);
    await number(0).click({ modifiers: ["Shift"] });
    await expect(selected).toHaveCount(1);
    await number(2).click({ modifiers: ["Shift"] });
    await expect(selected).toHaveCount(3);
    await page.locator(".invoice-toolbar .search input").fill("Beta");
    await expect(rows).toHaveCount(2);
    await expect(selected).toHaveCount(2);
    await page.locator(".invoice-toolbar .search input").fill("");
    await expect(rows).toHaveCount(3);
    await expect(selected).toHaveCount(2);
    await number(1).click();
    await expect(selected).toHaveCount(1);
    await expect(
      page.getByRole("region", {
        name: locale === "es" ? "Detalle del documento" : "Document details",
      }),
    ).toBeVisible();
  });

for (const locale of ["en", "es"]) {
  test(`recurrence icon identifies generated invoices: ${locale}`, async ({page}, info) => {
    await setup(page, locale);
    const label = locale === "es" ? "Creada mediante una regla de recurrencia" : "Created by a recurrence rule";
    const rows = info.project.name === "desktop" ? "tbody tr" : ".document-list-row";
    const recurring = page.locator(rows).filter({hasText:"INV-1"});
    const manual = page.locator(rows).filter({hasText:"INV-2"});
    await expect(recurring.getByRole("img", {name:label})).toBeVisible();
    await expect(manual.locator(".invoice-recurrence-icon")).toHaveCount(0);
    if (info.project.name === "desktop") {
      await recurring.locator(".row-link").focus();
      await expect(page.getByRole("tooltip")).toContainText(label);
    }
    if (info.project.name === "desktop")
      expect(await recurring.evaluate(el => el.getBoundingClientRect().height)).toBe(await manual.evaluate(el => el.getBoundingClientRect().height));
  });
}
