import { test, expect } from "@playwright/test";

for (const theme of ["light", "dark"]) {
  test(`settings groups and preferences remain usable in ${theme}`, async ({
    page,
  }, testInfo) => {
    let prefs = {
      locale: "en",
      themeMode: theme,
      globalHeaderPosition: "top",
      navigationDisplayMode: "iconsOnly",
    };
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
        return route.fulfill({
          json: { _id: "u1", userName: "tester", name: "Test" },
        });
      if (path === "/api/groups/user/tester")
        return route.fulfill({ json: [{ _id: "g1", name: "Business" }] });
      if (path.endsWith("/permissions"))
        return route.fulfill({
          json: {
            groupId: "g1",
            currentUserRole: "member",
            permissions: { canViewAllData: false, canManageBilling: false },
          },
        });
      if (path === "/api/users/me/preferences") {
        if (route.request().method() === "PATCH")
          prefs = { ...prefs, ...route.request().postDataJSON() };
        return route.fulfill({ json: prefs });
      }
      return route.fulfill({ status: 404, json: {} });
    });
    await page.goto("./settings");
    const settings = page.locator(".settings-page");
    await expect(
      settings.getByRole("heading", { name: "Navigation", exact: true }),
    ).toBeVisible();
    await expect(
      settings.getByRole("heading", { name: "Appearance & language" }),
    ).toBeVisible();
    await settings
      .getByRole("button", { name: "Icons & text", exact: true })
      .click();
    await expect(
      settings.getByRole("button", { name: "Icons & text", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    const collapse = page.locator(
      ".sidebar .sidebar-header[aria-expanded=true]",
    );
    if (await collapse.count()) await collapse.click();
    await settings
      .getByRole("button", { name: "Español", exact: true })
      .click();
    await expect(
      settings.getByRole("heading", { name: "Apariencia e idioma" }),
    ).toBeVisible();
    for (const width of [1440, 768, 320]) {
      await page.setViewportSize({ width, height: 1000 });
      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        )
        .toBe(true);
      const groups = await settings.locator(".quick-group").all();
      for (const group of groups) {
        const box = (await group.boundingBox())!;
        expect(box.width).toBeLessThanOrEqual(width);
      }
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.screenshot({
      path: testInfo.outputPath("settings.png"),
      fullPage: true,
    });
  });
}
