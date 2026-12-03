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
        themeMode: "light",
        lightThemeVariant: "blue",
        navigationDisplayMode: "iconsOnly",
      };
    else if (path.endsWith("/groups/user/tester"))
      data = [{ _id: "g1", name: "One" }];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: true },
      };
    else if (path === "/api/receipts")
      data = [
        {
          _id: "r1",
          groupId: "g1",
          clientName: "Marco Bundi",
          status: "issued",
          receiptNumber: "R026.26",
          issueDate: "2026-11-28",
          deliveryStatus: "not_sent",
          totals: { subtotal: 300, total: 300 },
          lines: [{ description: "Mantenimiento" }],
        },
        {
          _id: "r2",
          groupId: "g1",
          clientName: "Las Alondras Playa",
          status: "issued",
          receiptNumber: "R025.26",
          // Registered in October but issued in November: listed in November.
          registeredAt: "2026-10-29",
          issueDate: "2026-11-02",
          deliveryStatus: "sent",
          sentAt: "2026-11-03T09:00:00Z",
          subtotal: 60.4,
          total: 60.4,
          notes: "Llaves en recepción",
          lines: [{ description: "Limpieza de piscina" }],
        },
        {
          _id: "r3",
          groupId: "g1",
          clientName: "La Rosaleda II",
          status: "issued",
          receiptNumber: "R021.26",
          issueDate: "2026-10-23",
          deliveryStatus: "failed",
          deliveryError: "SMTP rejected",
          subtotal: 120,
          total: 120,
        },
        {
          _id: "r4",
          groupId: "g1",
          clientName: "Marco Bundi",
          status: "draft",
          registeredAt: "2026-11-30",
          subtotal: 50,
          total: 50,
        },
      ];
    else return route.fulfill({ status: 404, json: {} });
    await route.fulfill({ json: data });
  });
  await page.goto("./receipts");
}

const row = (page: Page, number: string) =>
  page.locator("tbody tr:not(.invoice-month)").filter({ hasText: number });

test("receipt register shows delivery, base, totals and counts", async ({
  page,
}) => {
  await setup(page, "en");
  const tabs = page.getByRole("group", { name: "Status" });
  await expect(tabs.getByRole("button", { name: /^All\s*4$/ })).toBeVisible();
  await expect(tabs.getByRole("button", { name: /^Drafts\s*1$/ })).toBeVisible();
  await expect(tabs.getByRole("button", { name: /^Issued\s*3$/ })).toBeVisible();

  // Column order matches the invoice register.
  await expect(page.locator("thead th")).toHaveText([
    /Number/,
    /Date/,
    /Client/,
    /Status/,
    /Sending/,
    /Taxable base/,
    /Total/,
    /Actions/,
  ]);

  await expect(
    row(page, "R025.26").locator('[data-column="deliveryStatus"]'),
  ).toHaveText("Sent");
  await expect(
    row(page, "R026.26").locator('[data-column="deliveryStatus"]'),
  ).toHaveText("Not sent");
  const failed = row(page, "R021.26").locator('[data-column="deliveryStatus"] span');
  await expect(failed).toHaveText("Delivery failed");
  await expect(failed).toHaveAttribute("title", "SMTP rejected");

  // Receipts without a currency are shown in euros, never as "—".
  await expect(
    row(page, "R026.26").locator('[data-column="subtotal"]'),
  ).toContainText("€300.00");
  await expect(row(page, "R026.26").locator('[data-column="total"]')).toContainText(
    "€300.00",
  );

  // Grouped by issue date: R025.26 (registered 29 Oct) sits in November.
  const months = page.locator(".invoice-month");
  await expect(months).toHaveText(["November 2026", "October 2026"]);
  await expect(
    row(page, "R025.26").locator('[data-column="date"]'),
  ).toContainText("Nov 2, 2026");

  const summary = page.locator(".document-register tfoot");
  await expect(summary.locator('[data-column="subtotal"]')).toHaveText("€530.40");
  await expect(summary.locator('[data-column="total"]')).toHaveText("€530.40");
  await expect(page.getByText("4 receipts", { exact: true })).toBeVisible();
});

test("receipt search covers concepts and notes", async ({ page }) => {
  await setup(page, "en");
  const search = page.getByPlaceholder("Search receipt, client or description…");
  await search.fill("piscina");
  await expect(page.locator("tbody tr:not(.invoice-month)")).toHaveCount(1);
  await expect(row(page, "R025.26")).toBeVisible();
  await search.fill("recepción");
  await expect(row(page, "R025.26")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters", exact: true }).click();
  await expect(page.locator("tbody tr:not(.invoice-month)")).toHaveCount(4);
});

test("receipt wording is masculine in Spanish", async ({ page }) => {
  await setup(page, "es");
  const tabs = page.getByRole("group", { name: "Estado" });
  await expect(tabs.getByRole("button", { name: /^Todos\s*4$/ })).toBeVisible();
  await expect(tabs.getByRole("button", { name: /^Emitidos\s*3$/ })).toBeVisible();
  await expect(
    row(page, "R026.26").locator('[data-column="status"]'),
  ).toHaveText("Emitido");
  await expect(
    row(page, "R025.26").locator('[data-column="deliveryStatus"]'),
  ).toHaveText("Enviado");
  await expect(
    row(page, "R026.26").locator('[data-column="deliveryStatus"]'),
  ).toHaveText("No enviado");
  await expect(page.getByText("4 recibos", { exact: true })).toBeVisible();
});
