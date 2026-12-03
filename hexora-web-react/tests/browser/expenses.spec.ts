import {openDateRange,applyDateRange} from "./toolbar-helpers";
import { test, expect, type Page } from "@playwright/test";
async function fixture(page: Page, denied = false) {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    let data: unknown;
    if (url.pathname === "/api/auth/login") data = { accessToken: "fixture-access", refreshToken: "fixture-refresh" };
    else if (url.pathname === "/api/auth/profile") data = { _id: "user1", userName: "test", name: "Test" };
    else if (url.pathname === "/api/users/me/preferences") data = { locale: "en", themeMode: "light", navigationDisplayMode: "automatic" };
    else if (url.pathname === "/api/groups/user/test") data = [{ _id: "business1", name: "One" }, { _id: "business2", name: "Two" }];
    else if (url.pathname.endsWith("/permissions")) data = { groupId: url.pathname.split("/")[3], currentUserRole: denied ? "member" : "owner", permissions: { canViewAllData: !denied, canManageBilling: !denied } };
    else if (url.pathname === "/api/expenses") {
      const groupId = url.searchParams.get("groupId");
      const current = Number(url.searchParams.get("page"));
      const search = url.searchParams.get("search") || "";
      const items = Array.from({ length: 60 }, (_, i) => ({ id: `${groupId}-${i}`, groupId, vendorName: `${groupId} vendor ${i}`, invoiceNumber: `E-${i}`, issueDate: "2026-12-01", subtotal: 100, taxTotal: 21, total: 121, currency: "EUR", notes: "Fixture note" })).filter((r) => `${r.vendorName} ${r.invoiceNumber}`.includes(search));
      data = { page: current, size: 50, total: items.length, totalPages: Math.ceil(items.length / 50), expenses: items.slice((current - 1) * 50, current * 50) };
    } else { await route.fulfill({ status: 404, json: { message: "Unexpected endpoint" } }); return; }
    await route.fulfill({ json: data });
  });
  await page.goto("./");
  await page.getByLabel("Email", { exact: true }).fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.locator(".welcome-business-open").first().click();
  await expect(page.locator(".business-home")).toBeVisible();
}
test("expenses paginate, search server data, retain filters and isolate businesses", async ({ page }) => {
  await fixture(page);
  await page.getByRole("button", { name: "Expenses", exact: true }).last().click();
  await page.getByRole("button", { name: "E-0", exact: true }).click();
  await expect(page.getByRole("complementary", { name: "View details" })).toContainText("Fixture note");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("button", { name: "E-50", exact: true })).toBeVisible();
  await page.getByLabel("Search vendor, number or description…").fill("E-59");
  await expect(page.getByRole("button", { name: "E-59", exact: true })).toBeVisible();
  await openDateRange(page);
  const request = page.waitForRequest((r) => r.url().includes("/api/expenses?") && new URL(r.url()).searchParams.get("to") === "2027-01-01");
  await page.getByLabel("To", { exact: true }).fill("2026-12-31");
  await applyDateRange(page);
  await request;
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page.getByRole("tab", { name: "Expenses", exact: true }).click();
  await expect(page.getByLabel("Search vendor, number or description…")).toHaveValue("E-59");
  await page.getByLabel("Business", { exact: true }).selectOption("business2");
  await page.goto("./expenses");
  await expect(page.getByText("business2 vendor 0", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Search vendor, number or description…")).toHaveValue("");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Expenses", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test("expenses deny direct links without a request", async ({ page }) => {
  await fixture(page, true);
  const requests: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/api/expenses")) requests.push(r.url()); });
  await page.goto("./expenses");
  await expect(page.getByText("You do not have permission to view data for this business.")).toBeVisible();
  expect(requests).toEqual([]);
});
test("expenses recover from errors and support Spanish dark mode", async ({ page }) => {
  await fixture(page);
  let fail = true;
  await page.route("**/api/expenses?**", async (route) => {
    if (fail) await route.fulfill({ status: 403, json: { message: "Forbidden" } });
    else await route.fulfill({ json: { page: 1, size: 50, total: 0, totalPages: 0, expenses: [] } });
  });
  await page.goto("./expenses");
  await expect(page.getByText("You do not have permission to view data for this business.")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.getByText("No expenses match these filters.")).toBeVisible();
  await page.route("**/api/users/me/preferences", route=>route.fulfill({json:{locale:"es",themeMode:"dark",navigationDisplayMode:"automatic"}}));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Gastos", exact: true })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
