import {openToolbarFilters,closeToolbarFilters} from "./toolbar-helpers";
import { test, expect, type Page } from "@playwright/test";
async function setup(page: Page, readonly = false) {
  const exports: string[] = [];
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url()),
      path = url.pathname.replace("/api", "");
    let data: unknown = {};
    if (path === "/auth/profile") data = { _id: "u1", userName: "tester" };
    else if (path === "/users/me/preferences")
      data = { locale: "es", navigationDisplayMode: "iconsOnly" };
    else if (path === "/groups/user/tester")
      data = [{ _id: "g1", name: "One" }];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: readonly ? "member" : "owner",
        permissions: { canViewAllData: true, canManageBilling: !readonly },
      };
    else if (path === "/presupuestos/group/g1")
      data = Array.from({ length: 52 }, (_, i) => ({
        _id: "q" + i,
        groupId: "g1",
        presupuestoNumber: "P-" + i,
        clientName: "Client " + i,
        status: i === 0 ? "draft" : "issued",
        currency: "EUR",
        totals: { total: 1234.56 },
        issueDate: "2026-12-02",
      }));
    else if (path === "/presupuestos/pdf/all") {
      exports.push(url.search);
      return route.fulfill({
        contentType: "application/zip",
        body: "fixture archive",
      });
    } else if (path === "/clients") data = [];
    else if (path.includes("/templates")) data = { templates: [] };
    await route.fulfill({ json: data });
  });
  await page.goto("./presupuestos");
  return exports;
}
test("compact toolbar filters, pagination, export scope and independent creation", async ({
  page,
}, info) => {
  const exports = await setup(page);
  const list = page.locator(".quotation-list");
  await expect(
    list.getByRole("heading", { name: "Presupuestos", exact: true }),
  ).toBeVisible();
  await expect(list.locator("tbody tr")).toHaveCount(50);
  await list.getByRole("button", { name: "Siguiente", exact: true }).click();
  await expect(list.locator("tbody tr")).toHaveCount(2);
  await openToolbarFilters(page);
  await page
    .getByRole("combobox", { name: "Estado", exact: true })
    .selectOption("draft");
  await closeToolbarFilters(page);
  await expect(list.locator("tbody tr")).toHaveCount(1);
  const download = page.waitForEvent("download");
  await list.getByRole("button", { name: "Exportar ambos módulos", exact: true }).click();
  await download;
  expect(exports).toEqual(["?groupId=g1"]);
  await list
    .getByRole("button", { name: "Limpiar filtros", exact: true })
    .click();
  await expect(list.locator("tbody tr")).toHaveCount(50);
  await expect(list.getByRole("button", { name: "Nuevo presupuesto", exact: true })).toBeVisible();
  await expect(list.getByRole("button", { name: "Nueva propuesta", exact: true })).toHaveCount(0);
  await page.screenshot({
    path: `/tmp/hexora-quotation-toolbar-${info.project.name}.png`,
  });
  if (info.project.name === "desktop") {
    const height = await list
      .locator("tbody tr")
      .first()
      .evaluate((e) => e.getBoundingClientRect().height);
    expect(height).toBeGreaterThanOrEqual(40);
    expect(height).toBeLessThanOrEqual(44);
  }
});
test("creation choices preserve independent routes", async ({ page }) => {
  await setup(page);
  await page.locator(".quotation-list").getByRole("button", { name: "Nuevo presupuesto", exact: true }).click();
  await expect(page).toHaveURL(/createQuotation/);
  await page.goto("./proposals");
  await page.locator(".quotation-list").getByRole("button", { name: "Nueva propuesta", exact: true }).click();
  await expect(page).toHaveURL(/createProposal/);
});
test("read only access hides creation control", async ({ page }) => {
  await setup(page, true);
  await expect(page.locator(".quotation-list tbody tr")).toHaveCount(50);
  await expect(
    page
      .locator(".quotation-list")
      .getByRole("button", { name: "Nuevo presupuesto", exact: true }),
  ).toHaveCount(0);
});
