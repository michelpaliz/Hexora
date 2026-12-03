import { test, expect, type Page } from "@playwright/test";
async function fixture(page: Page, denied = false) {
  let preferences = { locale: "en", themeMode: "light", navigationDisplayMode: "iconsAndText" };
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    let data: unknown;
    if (url.pathname === "/api/auth/login") data = { accessToken: "fixture-access", refreshToken: "fixture-refresh" };
    else if (url.pathname === "/api/auth/profile") data = { _id: "user1", userName: "test", name: "Test" };
    else if (url.pathname === "/api/users/me/preferences") {
      if (route.request().method() !== "GET") preferences = {...preferences, ...route.request().postDataJSON()};
      data = preferences;
    }
    else if (url.pathname === "/api/groups/user/test") data = [{ _id: "business1", name: "One", features: { premiumEmail: true, premiumBanking: false, premiumAiChat: false, premiumRoutes: true }, subscription: { planName: "Recorded plan", status: "trial", basePrice: { amount: 25, currency: "EUR" }, billingFrequency: "Monthly", freePeriodEndsAt: "2027-01-31", premiumEntitlements: [{ key: "email", status: "active", price: { amount: 5, currency: "EUR" }, expiresAt: "2027-01-31" }] } }, { _id: "business2", name: "Two" }];
    else if (url.pathname.endsWith("/permissions")) data = { groupId: url.pathname.split("/")[3], currentUserRole: denied ? "member" : "owner", permissions: { canViewAllData: !denied, canManageBilling: !denied } };
    else if (url.pathname.endsWith("/quick-notes")) {
      const groupId = url.pathname.split("/")[3];
      data = { notes: Array.from({ length: 60 }, (_, i) => ({ id: `${groupId}-${i}`, groupId, title: `Note ${i}`, details: `${groupId} detail ${i}\nSecond line`, status: i % 2 ? "done" : "todo", client: { id: "client1", name: "Client" }, assignees: [{ id: "user1", name: "Alex" }], dueDate: null })), columnLimits: { todo: null, in_progress: null, done: null } };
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
test("premium shows actual terms and flags, restores tabs and isolates businesses", async ({ page }) => {
  await fixture(page);
  const dismissMenu = async () => {
    await expect(page.locator(".premium-page")).toBeVisible();
    if (await page.locator(".mobile-menu-scrim").isVisible())
      await page.locator(".sidebar-header").click();
  };
  await page.goto("./premiumPlans");
  await dismissMenu();
  const premium = page.locator(".premium-page");
  await expect(premium.getByRole("heading", { name: "Plans and Premium", exact: true })).toBeVisible();
  await expect(premium.getByRole("region", { name: "Business email", exact: true })).toContainText("Enabled");
  await expect(premium.getByRole("region", { name: "Banking and automation", exact: true })).toContainText("Not enabled");
  await expect(premium.getByRole("region", { name: "Route optimization", exact: true })).toContainText("Enabled");
  await premium.getByRole("tab", { name: "My plan", exact: true }).click();
  await expect(premium.getByRole("heading", { name: "Recorded plan" })).toBeVisible();
  await expect(premium.getByText("€25.00", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page.locator(".workspace-tabs").getByRole("tab", { name: "Premium features", exact: true }).click();
  await premium.getByRole("tab", { name: "My plan", exact: true }).click();
  await expect(premium.getByRole("heading", { name: "Recorded plan" })).toBeVisible();
  await page.getByLabel("Business", { exact: true }).selectOption("business2");
  await page.goto("./premiumPlans");
  await dismissMenu();
  await expect(premium.getByRole("region", { name: "Business email", exact: true })).toContainText("Access not specified");
  await premium.getByRole("tab", { name: "My plan", exact: true }).click();
  await expect(premium.getByText("This business has no recorded subscription terms.")).toBeVisible();
  await expect(premium.getByText("€25.00", { exact: true })).toHaveCount(0);
  await page.reload();
  await dismissMenu();
  await expect(premium.getByRole("heading", { name: "Plans and Premium", exact: true })).toBeVisible();
  await page.locator("#bottom-preferences").click();
  const preferences = page.getByRole("dialog");
  await preferences.getByRole("button", { name: "Español", exact: true }).click();
  await expect(premium.getByRole("heading", { name: "Planes y Premium", exact: true })).toBeVisible();
  await preferences.getByRole("button", { name: "Oscuro", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("premium direct links preserve the existing admin visibility guard", async ({ page }) => {
  await fixture(page, true);
  await page.goto("./premiumPlans");
  await expect(page.getByText("You do not have permission to view data for this business.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recorded plan" })).toHaveCount(0);
});
