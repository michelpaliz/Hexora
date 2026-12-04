import { fixturePdf } from "../fixtures/pdf";
import { test, expect, type Page } from "@playwright/test";
async function setup(page: Page, mode = "normal") {
  const writes: string[] = [];
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/auth/profile")
      return route.fulfill({ json: { id: "u1", userName: "tester" } });
    if (path === "/api/users/me/preferences")
      return route.fulfill({ json: { locale: "en", themeMode: "light" } });
    if (path === "/api/groups/user/tester")
      return route.fulfill({ json: [{ id: "g1", name: "Business" }] });
    if (path.endsWith("/permissions"))
      return route.fulfill({
        json: {
          groupId: "g1",
          currentUserRole: "owner",
          permissions: {
            canViewAllData: true,
            canManageBilling: mode !== "denied",
          },
        },
      });
    if (path === "/api/expenses" && route.request().method() === "POST") {
      writes.push(route.request().postData() || "");
      return mode === "uncertain"
        ? route.fulfill({ status: 500, json: {} })
        : route.fulfill({ json: { ok: true, expenseId: "e1" } });
    }
    if (path === "/api/expenses")
      return route.fulfill({
        json: { page: 1, size: 50, total: 0, totalPages: 0, expenses: [] },
      });
    return route.fulfill({ status: 404, json: {} });
  });
  await page.goto("./expenses");
  return writes;
}
async function complete(page: Page) {
  await page.getByRole("button", { name: "New expense", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Continue", exact: true }),
  ).toBeDisabled();
  await page
    .getByLabel("Expense document")
    .setInputFiles({
      name: "invoice.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(fixturePdf()),
    });
  await expect(
    page.locator(".hexora-pdf canvas").first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Supplier", { exact: true }).fill("Test supplier");
  await page.getByLabel("Invoice date", { exact: true }).fill("2026-12-02");
  await page.getByLabel("Subtotal", { exact: true }).fill("100");
  await page.getByLabel("Tax", { exact: true }).fill("21");
  await page.getByLabel("Total", { exact: true }).fill("121");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Review expense" }),
  ).toBeVisible();
  await expect(
    page.locator(".hexora-pdf canvas").first(),
  ).toBeVisible();
}
test("document, details, review and explicit saving", async ({
  page,
}, info) => {
  const writes = await setup(page);
  await complete(page);
  expect(writes).toHaveLength(0);
  if (await page.locator('.mobile-workspace-title').isVisible()) {
    await page.locator('.tab-history summary').click();
    await page.locator('.workspace-switcher-row').getByRole('button', {name:'Home',exact:true}).click();
    await page.locator('.tab-history summary').click();
    await page.locator('.workspace-switcher-row').getByRole('button', {name:/^Expenses/}).click();
  } else {
    await page.getByRole("tab", { name: "Home", exact: true }).click();
    await page.getByRole("tab", { name: /Expenses/ }).click();
  }
  await expect(page.getByRole("heading", { name: "Review expense" })).toBeVisible();
  await expect(page.locator(".hexora-pdf canvas").first()).toBeVisible();
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `/tmp/hexora-expense-${info.project.name}.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "Save expense", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Expense saved" }),
  ).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(writes[0]).toContain('name="groupId"');
  expect(writes[0]).toContain('name="file"; filename="invoice.pdf"');
  await page
    .getByRole("button", { name: "Back to expenses", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "New expense", exact: true }),
  ).toBeVisible();
});
test("uncertain save retains draft and prevents duplicate submission", async ({
  page,
}) => {
  const writes = await setup(page, "uncertain");
  await complete(page);
  await page.getByRole("button", { name: "Save expense", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Saving could not be confirmed",
  );
  await expect(
    page.getByRole("button", { name: "Save expense", exact: true }),
  ).toBeDisabled();
  await expect(
    page.locator(".hexora-pdf canvas").first(),
  ).toBeVisible();
  expect(writes).toHaveLength(1);
});
test("read-only users cannot create expenses", async ({ page }) => {
  await setup(page, "denied");
  await expect(
    page.getByRole("heading", { name: "Expenses", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "New expense", exact: true }),
  ).toHaveCount(0);
});
