import { test, expect } from "@playwright/test";
test("income tree preserves branch state across compact mode, navigation and reload", async ({
  page,
}) => {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    let data: unknown;
    if (url.pathname === "/api/auth/login")
      data = { accessToken: "test-access", refreshToken: "test-refresh" };
    else if (url.pathname === "/api/auth/profile")
      data = { _id: "user1", userName: "test", name: "Test" };
    else if (url.pathname === "/api/users/me/preferences")
      data = {
        navigationLayout: "split",
        locale: "en",
        themeMode: "light",
        navigationDisplayMode: "iconsAndText",
      };
    else if (url.pathname === "/api/groups/user/test")
      data = [{ _id: "business1", name: "One" }];
    else if (url.pathname.endsWith("/permissions"))
      data = {
        groupId: "business1",
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: true },
      };
    else if (url.pathname === "/api/recurring-receipts") data = [];
    else
      return route.fulfill({
        status: 404,
        json: { message: "Unexpected endpoint" },
      });
    await route.fulfill({ json: data });
  });
  await page.goto("./");
  await page.getByLabel("Email", { exact: true }).fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("button", { name: "One", exact: true }).click();
  await page.goto("./invoices");
  const tree = page.locator(".navigation-tree");
  const expandSidebar = async () => {
    const expand = page.getByRole("button", { name: "Expand menu", exact: true });
    if (await expand.count()) await expand.click();
  };
  await expandSidebar();
  const branch = (name: string) => tree.getByRole("button", { name, exact: true }).filter({ has: page.locator(".tree-chevron") });
  await expect(branch("Income")).toHaveAttribute("aria-expanded", "true");
  await expect(branch("Invoices")).toHaveAttribute("aria-expanded", "true");
  await branch("Clients").click();
  await expect(tree.getByRole("button", { name: "Organize clients", exact: true })).toBeVisible();
  await branch("Clients").click();
  await branch("Receipts").click();
  await page.locator(".sidebar").getByRole("button", { name: "Collapse menu", exact: true }).click();
  await expandSidebar();
  await expect(branch("Receipts")).toHaveAttribute("aria-expanded", "true");
  await expect(branch("Clients")).toHaveAttribute("aria-expanded", "false");
  await tree.getByRole("button", { name: "Recurring receipts", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Recurring receipts", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "No recurring series yet", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Recurring receipts", exact: true })).toBeVisible();
  await expandSidebar();
  await expect(branch("Receipts")).toHaveAttribute("aria-expanded", "true");
  await expect(branch("Clients")).toHaveAttribute("aria-expanded", "false");
});
