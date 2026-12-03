import { test, expect, type Page } from "@playwright/test";
import { flattenNavigation } from "../../src/app/navigation-tree";
async function fixture(page: Page, limited = false) {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    let data: unknown;
    if (url.pathname === "/api/auth/login")
      data = { accessToken: "test-access", refreshToken: "test-refresh" };
    else if (url.pathname === "/api/auth/profile")
      data = { _id: "u1", userName: "tester" };
    else if (url.pathname === "/api/users/me/preferences")
      data = {
        locale: "es",
        themeMode: "light",
        navigationDisplayMode: "iconsAndText",
      };
    else if (url.pathname === "/api/groups/user/tester")
      data = [
        {
          _id: "g1",
          name: "One",
          features: { premiumAiChat: true, premiumEmail: true, premiumBanking: true },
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
  await expect(
    page.getByRole("tab", { name: "Inicio", exact: true }),
  ).toBeVisible();
}

test("all navigation destinations remain available in the tree", async ({
  page,
}, info) => {
  await fixture(page);
  if (await page.locator('.app-shell').evaluate(el => el.classList.contains('compact'))) await page.locator('.collapse-action').click();
  const tree = page.locator(".navigation-tree");
  // Expand every registered branch, including nested bank analytics, rather
  // than freezing coverage at the number of destinations present last month.
  const closed = tree.locator('button[aria-expanded="false"]');
  while (await closed.count()) await closed.first().click();
  const destinations = flattenNavigation().filter(node => node.destination);
  await expect(tree.locator("button:not([aria-expanded])")).toHaveCount(destinations.length);
  const names = await tree.locator("button:not([aria-expanded])").evaluateAll(buttons =>
    buttons.map(button => button.getAttribute("aria-label")),
  );
  expect(new Set(names).size).toBe(destinations.length);
  await page.screenshot({ path: info.outputPath("tree-light.png") });
  await page.evaluate(() => {
    document.documentElement.dataset.theme = "dark";
  });
  await page.screenshot({ path: info.outputPath("tree-dark.png") });
  await expect(
    tree.getByRole("button", { name: "Calendario", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
