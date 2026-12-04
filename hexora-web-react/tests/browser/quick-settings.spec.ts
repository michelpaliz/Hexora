import { test, expect } from "@playwright/test";
import { expandBarActions } from "./workspace-switch";

test("quick preferences preserve the tree and persist bar, appearance and language with recoverable errors", async ({ page }) => {
  let preferences: Record<string, unknown> = { locale: "en", themeMode: "light", navigationDisplayMode: "iconsAndText", navigationLayout: "split" };
  let fail = false;
  const writes: unknown[] = [];
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown;
    if (path === "/api/auth/login") data = { accessToken: "fixture", refreshToken: "fixture" };
    else if (path === "/api/auth/profile") data = { _id: "u", userName: "tester" };
    else if (path === "/api/users/me/preferences") {
      if (route.request().method() === "PATCH") {
        writes.push(route.request().postDataJSON());
        if (fail) return route.fulfill({ status: 500, json: { message: "Failed" } });
        preferences = { ...preferences, ...route.request().postDataJSON() };
      }
      data = preferences;
    } else if (path === "/api/groups/user/tester") data = [{ _id: "b", name: "One" }];
    else if (path.endsWith("/permissions")) data = { groupId: "b", currentUserRole: "owner", permissions: { canViewAllData: true, canManageBilling: true } };
    else if (path === "/api/announcements") data = { announcements: [] };
    else return route.fulfill({ status: 404, json: {} });
    await route.fulfill({ json: data });
  });
  await page.goto("./");
  await page.getByLabel("Email", { exact: true }).fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("button", { name: "One", exact: true }).click();
  await expandBarActions(page);
  await page.getByRole("button", { name: "Quick preferences", exact: true }).click();
  const panel = page.locator(".quick-popover");
  await expect(panel).toHaveAttribute("role", "dialog");
  await expect(panel.getByRole("button", { name: "Close", exact: true })).toBeFocused();
  const originalViewport = page.viewportSize()!;
  await page.setViewportSize({ width: 568, height: 320 });
  const expectPanelFits = async () => {
    await expect.poll(async () => {
      const box = (await panel.boundingBox())!;
      return box.y >= 0 && box.x >= 0 && box.y + box.height <= page.viewportSize()!.height && box.x + box.width <= page.viewportSize()!.width;
    }).toBe(true);
  };
  await expectPanelFits();
  await panel.getByRole("button", { name: "Top", exact: true }).click();
  await expect(page.locator(".app-shell")).toHaveAttribute("data-bar-position", "top");
  await expectPanelFits();
  await panel.getByRole("button", { name: "Bottom", exact: true }).click();
  await expect(page.locator(".app-shell")).toHaveAttribute("data-bar-position", "bottom");
  await expectPanelFits();
  await panel.getByRole("button", { name: "All preferences", exact: true }).scrollIntoViewIfNeeded();
  await expect(panel.getByRole("button", { name: "All preferences", exact: true })).toBeInViewport();
  await page.setViewportSize(originalViewport);
  // Legacy layout preferences stay readable, but React has one navigation tree.
  await expect(panel.getByRole("button", { name: "Unified", exact: true })).toHaveCount(0);
  await expect(page.locator(".app-shell")).toHaveAttribute("data-navigation-layout", "tree");
  await panel.getByRole("button", { name: "Top", exact: true }).click();
  await expect(page.locator(".app-shell")).toHaveAttribute("data-bar-position", "top");
  expect((await page.locator(".global-bottom-bar").boundingBox())!.y).toBe(0);
  await panel.getByRole("switch").click();
  await expect(page.locator(".global-bottom-bar")).toHaveClass(/bar-collapsed/);
  await panel.getByRole("switch").click();
  await expect(page.locator(".global-bottom-bar")).not.toHaveClass(/bar-collapsed/);
  await panel.getByRole("button", { name: "Icons", exact: true }).click();
  await expect(page.locator(".app-shell")).toHaveClass(/compact/);
  await panel.getByRole("button", { name: "Blue light", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "lightBlue");
  fail = true;
  await panel.getByRole("button", { name: "Dark", exact: true }).click();
  await expect(panel.getByRole("alert")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "lightBlue");
  fail = false;
  await panel.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await panel.getByRole("button", { name: "Español", exact: true }).click();
  await expect(panel.getByRole("button", { name: "Todas las preferencias" })).toBeVisible();
  await page.screenshot({ path: `/tmp/hexora-quick-${test.info().project.name}.png` });
  await page.keyboard.press("Escape");
  await expect(page.locator("#bottom-preferences")).toBeFocused();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".app-shell")).toHaveAttribute("data-bar-position", "top");
  expect(writes.some(write => write !== null && typeof write === "object" && Object.hasOwn(write, "navigationLayout"))).toBe(false);
  await page.locator("#bottom-preferences").click();
  await panel.getByRole("button", { name: "Todas las preferencias" }).click();
  await expect(page.locator(".quick-popover")).toHaveCount(0);
  await expect(page.locator(".settings-page .quick-settings")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
