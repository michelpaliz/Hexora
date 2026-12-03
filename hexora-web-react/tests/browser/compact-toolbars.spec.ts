import { test, expect } from "@playwright/test";
const routes = [
  "invoices",
  "receipts",
  "presupuestos",
  "proposals",
  "expenses",
  "clients",
  "providers",
  "services",
  "workers",
  "bank",
  "quickNotes",
  "notifications",
  "calendar",
  "invoiceClients",
];
for (const width of [320, 390, 768, 1024, 1440])
  test(`compact search toolbars fit ${width}px with both sidebar states`, async ({
    page,
  }, info) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width, height: 900 });
    const theme =
      width === 768 ? "dark" : width === 1024 ? "light" : "lightBlue";
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      sessionStorage.setItem(
        "hexora.react.session",
        JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
      );
      sessionStorage.setItem("hexora.react.business.u1", "g1");
    });
    await page.route("**/api/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      let data: unknown;
      if (path === "/api/auth/profile")
        data = { _id: "u1", userName: "tester", name: "Mobile user" };
      else if (path === "/api/users/me/preferences")
        data = {
          locale: "es",
          themeMode: theme,
          navigationDisplayMode: "iconsOnly",
        };
      else if (path === "/api/groups/user/tester")
        data = [
          {
            _id: "g1",
            name: "Empresa de mantenimiento con nombre largo",
            features: {
              premiumAiChat: true,
              premiumEmail: true,
              premiumBanking: true,
            },
          },
        ];
      else if (path.endsWith("/permissions"))
        data = {
          groupId: "g1",
          currentUserRole: "owner",
          permissions: { canViewAllData: true, canManageBilling: true },
        };
      else if (path === "/api/groups/g1")
        data = { _id: "g1", name: "Empresa", features: {} };
      else if (path === "/api/agenda/work")
        data = { items: [], total: 0, hasMore: false };
      else if (path === "/api/announcements") data = { announcements: [] };
      else if (path === "/api/statements") data = { count: 0, batches: [] };
      else if (
        path === "/api/invoices/summary" ||
        path === "/api/expenses/summary-totals"
      )
        data = { total: 0 };
      else if (
        /\/invoices\/group\/|\/events\/group\/|\/private-documents$/.test(
          path,
        ) ||
        ["/api/clients", "/api/services", "/api/providers"].includes(path)
      )
        data = [];
      else return route.fulfill({ status: 404, json: {} });
      await route.fulfill({ json: data });
    });

    for (const route of routes) {
      await test.step(route, async () => {
        await page.goto("./" + route, { waitUntil: "networkidle" });
        await page.evaluate(
          (theme) => (document.documentElement.dataset.theme = theme),
          theme,
        );
        const toolbar = page.locator(".compact-page-toolbar").first();
        await expect(toolbar).toBeVisible();
        for (const expanded of [false, true]) {
          const menu = page.locator(".sidebar > .sidebar-header");
          if (
            (await menu.count()) &&
            ((await menu.getAttribute("aria-expanded")) === "true") !== expanded
          )
            await menu.click();
          await page.waitForTimeout(300);
          await expect
            .poll(async () =>
              toolbar.evaluate((el) =>
                Math.ceil(el.scrollWidth - el.clientWidth),
              ),
            )
            .toBeLessThanOrEqual(1);
          expect
            .soft(
              await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth + 1,
              ),
              route,
            )
            .toBe(true);
          const headerActions = page.locator(
            ".workspace-content > section > .page-heading > button:not(:has(svg.lucide-info))",
          );
          expect
            .soft(
              await headerActions.count(),
              route + " header has no separate actions",
            )
            .toBe(0);
        }
        if (["invoices", "expenses", "workers", "calendar"].includes(route))
          await page.screenshot({
            path: info.outputPath(route + "-" + width + ".png"),
          });
      });
    }
    expect(errors).toEqual([]);
  });

test("filter dialogs preserve cancellation, apply date ranges and restore keyboard focus", async ({
  page,
}) => {
  const width = 390,
    theme = "dark";
  await page.setViewportSize({ width, height: 844 });
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown;
    if (path === "/api/auth/profile")
      data = { _id: "u1", userName: "tester", name: "Mobile user" };
    else if (path === "/api/users/me/preferences")
      data = {
        locale: "es",
        themeMode: theme,
        navigationDisplayMode: "iconsOnly",
      };
    else if (path === "/api/groups/user/tester")
      data = [
        {
          _id: "g1",
          name: "Empresa de mantenimiento con nombre largo",
          features: {
            premiumAiChat: true,
            premiumEmail: true,
            premiumBanking: true,
          },
        },
      ];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: true },
      };
    else if (path === "/api/groups/g1")
      data = { _id: "g1", name: "Empresa", features: {} };
    else if (path === "/api/agenda/work")
      data = { items: [], total: 0, hasMore: false };
    else if (path === "/api/announcements") data = { announcements: [] };
    else if (path === "/api/statements") data = { count: 0, batches: [] };
    else if (
      path === "/api/invoices/summary" ||
      path === "/api/expenses/summary-totals"
    )
      data = { total: 0 };
    else if (
      /\/invoices\/group\/|\/events\/group\/|\/private-documents$/.test(path) ||
      ["/api/clients", "/api/services", "/api/providers"].includes(path)
    )
      data = [];
    else return route.fulfill({ status: 404, json: {} });
    await route.fulfill({ json: data });
  });

  await page.goto("./expenses", { waitUntil: "networkidle" });
  const toolbar = page.locator(".compact-page-toolbar"),
    trigger = toolbar.locator(".compact-filter-trigger");
  await trigger.click();
  const filters = page.locator(".compact-filter-dialog");
  await expect(filters).toBeVisible();
  await filters.locator(".range-trigger").click();
  const range = page.locator(".date-range-dialog");
  await range.locator("input[type=date]").first().fill("2026-12-01");
  await page.keyboard.press("Escape");
  await expect(range).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(filters).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(toolbar.locator(".compact-filter-count")).toHaveCount(0);
  await trigger.click();
  await filters.locator(".range-trigger").click();
  await range.locator("input[type=date]").first().fill("2026-12-01");
  await range.locator("input[type=date]").last().fill("2026-12-31");
  await range.locator("button[type=submit]").click();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(toolbar.locator(".compact-filter-count")).toHaveText("1");
  await page.getByRole("tab", { name: /Expenses|Gastos/, exact: true }).click();
  await trigger.click();
  await filters.locator(".range-trigger").click();
  await expect(range.locator("input[type=date]").first()).toHaveValue(
    "2026-12-01",
  );
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await toolbar
    .locator(".icon-button")
    .filter({ has: page.locator("svg.lucide-filter-x") })
    .click();
  await expect(toolbar.locator(".compact-filter-count")).toHaveCount(0);
});
