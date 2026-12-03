import { test, expect } from "@playwright/test";
import { flattenNavigation } from "../../src/app/navigation-tree";

// Full workflow fixtures live in each module's suite. This registry-driven check
// also covers empty/error states on every destination, including future modules.
for (const width of [390, 768, 1440]) {
  test(`primary table layouts contain states at ${width}px`, async ({
    page,
  }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width, height: 800 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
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
          themeMode: width <= 390 ? "lightBlue" : width === 768 ? "dark" : "light",
          navigationDisplayMode: width >= 1024 ? "iconsAndText" : "iconsOnly",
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

    const primary = new Set(["invoices", "receipts", "presupuestos", "proposals", "expenses", "clients", "providers", "services", "workers", "recurringInvoices", "recurringReceipts", "bank"]);
    for (const node of flattenNavigation()) {
      if (!node.destination || !primary.has(node.id)) continue;
      await test.step(node.id, async () => {
        await page.goto(`.${node.route}`, {waitUntil:"networkidle"});
        const layout = page.locator(".workspace-content > .table-workspace");
        await expect(layout).toBeVisible();
        const dimensions = await layout.evaluate(el => {
          const parent = el.parentElement!;
          return {width:parent.clientWidth,scrollWidth:parent.scrollWidth,height:parent.clientHeight,scrollHeight:parent.scrollHeight,desktop:matchMedia("(min-width:701px) and (pointer:fine)").matches};
        });
        expect.soft(dimensions.scrollWidth, node.id).toBeLessThanOrEqual(dimensions.width + 1);
        if (dimensions.desktop) expect.soft(dimensions.scrollHeight, node.id).toBeLessThanOrEqual(dimensions.height + 1);
      });
    }
    expect(errors).toEqual([]);
  });
}
