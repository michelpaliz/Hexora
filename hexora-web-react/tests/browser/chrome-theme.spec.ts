import { test, expect } from "@playwright/test";
test("Claro azul uses dark chrome and keeps light workspace and popovers", async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("hexora.react.session", JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }));
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/auth/profile") return route.fulfill({ json: { id: "u1", userName: "tester" } });
    if (path === "/api/users/me/preferences") return route.fulfill({ json: { locale: "en", themeMode: "light", lightThemeVariant: "blue" } });
    if (path === "/api/groups/user/tester") return route.fulfill({ json: [{ id: "g1", name: "Business" }] });
    if (path.endsWith("/permissions")) return route.fulfill({ json: { groupId: "g1", currentUserRole: "owner", permissions: { canViewAllData: true, canManageBilling: true } } });
    if (path === "/api/telegram/account") return route.fulfill({ json: { accounts: [] } });
    return route.fulfill({ status: 404, json: {} });
  });
  await page.goto("./telegram");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "lightBlue");
  for (const selector of [".sidebar", ".tab-strip", ".global-bottom-bar"]) {
    await expect(page.locator(selector)).toHaveCSS("background-color", "rgb(20, 38, 58)");
  }
  await expect(page.getByRole("tab", { name: "Home", exact: true })).toHaveCSS("color", "rgb(241, 245, 252)");
  await expect(page.locator(".workspace-tab").filter({ has: page.getByRole("tab", { name: "Telegram", exact: true }) })).toHaveCSS("background-color", "rgb(234, 242, 255)");
  await page.getByRole("button", { name: "Quick preferences", exact: true }).click();
  await expect(page.locator(".bottom-popover")).toHaveCSS("background-color", "rgb(248, 251, 255)");
  await expect(page.locator(".bottom-popover")).toHaveCSS("color", "rgb(20, 33, 56)");
  await page.screenshot({ path: `/tmp/hexora-claro-azul-${testInfo.project.name}.png`, fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Quick preferences", exact: true }).click();
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
  await expect(page.locator(".tab-strip")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(page.locator(".sidebar")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await expect(page.locator(".tab-strip")).toHaveCSS("background-color", "rgb(25, 43, 64)");
  await expect(page.locator(".sidebar")).toHaveCSS("background-color", "rgb(25, 43, 64)");
  if (!await page.locator(".app-shell").evaluate(el => el.classList.contains("compact"))) {
    await page.locator(".collapse-action").click();
  }
  await page.locator(".navigation-tree").getByRole("button", { name: "Income", exact: true }).click();
  const flyout = page.locator(".tree-flyout");
  await expect(flyout).toBeVisible();
  for (const [theme, background] of [
    ["dark", "rgb(25, 43, 64)"],
    ["light", "rgb(255, 255, 255)"],
    ["lightBlue", "rgb(20, 38, 58)"],
  ]) {
    await page.evaluate(value => document.documentElement.setAttribute("data-theme", value), theme!);
    await expect(flyout).toHaveCSS("background-color", background!);
    await expect(page.locator(".sidebar")).toHaveCSS("background-color", background!);
  }
  await page.keyboard.press("Escape");
  await expect(flyout).toHaveCount(0);
});
