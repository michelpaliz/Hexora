import { test, expect } from "@playwright/test";

test("settings mirrors workspace controls and preserves business scope without business-data writes", async ({ page }) => {
  const writes: string[] = [];
  let preferences = {locale: "en", themeMode: "light", navigationDisplayMode: "iconsOnly"};
  await page.addInitScript(() => sessionStorage.setItem("hexora.react.session", JSON.stringify({accessToken: "fixture", refreshToken: "fixture"})));
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (route.request().method() !== "GET") writes.push(path);
    let data: unknown;
    if (path === "/api/auth/profile") data = {_id: "u1", userName: "tester", name: "Test User"};
    else if (path === "/api/users/me/preferences") {
      if (route.request().method() !== "GET") preferences = {...preferences, ...route.request().postDataJSON()};
      data = preferences;
    }
    else if (path === "/api/groups/user/tester") data = [{_id: "g1", name: "First business"}, {_id: "g2", name: "Second business"}];
    else if (path.endsWith("/permissions")) data = {groupId: path.split("/")[3], currentUserRole: "member", permissions: {canViewAllData: false, canManageBilling: false}};
    else return route.fulfill({status: 404, json: {error: "Unexpected request"}});
    await route.fulfill({json: data});
  });
  await page.goto("./");
  await page.getByRole("button", {name: "First business", exact: true}).click();
  await page.goto("./settings");
  const settings = page.locator(".settings-page");
  await expect(settings.getByRole("heading", {name: "Settings", exact: true})).toBeVisible();
  await expect(settings.getByText("Test User", {exact: true})).toBeVisible();
  await settings.getByRole("button", {name: "Dark", exact: true}).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.locator("#bottom-preferences").click();
  await expect(page.getByRole("dialog").getByRole("button", {name: "Dark", exact: true})).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await page.getByRole("tab", {name: "Home", exact: true}).click();
  await page.getByRole("tab", {name: "Settings", exact: true}).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(settings.getByRole("button", {name: "Dark", exact: true})).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Business", {exact: true}).selectOption("g2");
  await page.goto("./settings");
  await expect(settings.getByText("Second business", {exact: true})).toBeVisible();
  await expect(settings.getByText("First business", {exact: true})).toHaveCount(0);
  await settings.getByRole("button", {name: "Español", exact: true}).click();
  await expect(settings.getByRole("heading", {name: "Ajustes", exact: true})).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.reload();
  await expect(settings.getByRole("heading", {name: "Ajustes", exact: true})).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(writes).toEqual(["/api/users/me/preferences", "/api/users/me/preferences"]);
});
