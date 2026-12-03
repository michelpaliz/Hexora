import { test, expect, type Page } from "@playwright/test";
async function fixture(page: Page, limited = false, layout = "unified") {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    let data: unknown;
    if (url.pathname === "/api/auth/login")
      data = { accessToken: "test-access", refreshToken: "test-refresh" };
    else if (url.pathname === "/api/auth/profile")
      data = { _id: "u1", userName: "tester" };
    else if (url.pathname === "/api/users/me/preferences")
      data = {
        navigationLayout: layout,
        locale: "es",
        themeMode: "light",
        navigationDisplayMode: "iconsAndText",
      };
    else if (url.pathname === "/api/groups/user/tester")
      data = [
        {
          _id: "g1",
          name: "One",
          features: { premiumAiChat: true, premiumEmail: true },
        },
      ];
    else if (url.pathname.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: limited ? "member" : "owner",
        permissions: { canViewAllData: !limited, canManageBilling: !limited },
      };
    else if (url.pathname === "/api/agenda/work")
      data = { items: [], total: 0, hasMore: false };
    else if (url.pathname.includes("/invoices/group/")) data = [];
    else return route.fulfill({ status: 404, json: {} });
    await route.fulfill({ json: data });
  });
  await page.goto("./");
  await page.getByLabel("Email", { exact: true }).fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("button", { name: "One", exact: true }).click();
  await expect(page.locator(".dashboard-heading h1")).toBeVisible();
}

test("saved split preferences render one tree and retain leaf selection on reload", async ({
  page,
}) => {
  await fixture(page, false, "split");
  await page
    .locator(".navigation-tree")
    .getByRole("button", { name: "Calendario", exact: true })
    .click();
  await page.reload();
  await expect(page.locator(".split-context")).toHaveCount(0);
  await expect(
    page.getByRole("tab", { name: "Calendario", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(
    page
      .locator(".navigation-tree")
      .getByRole("button", { name: "Calendario", exact: true }),
  ).toHaveAttribute("aria-current", "page");
});
