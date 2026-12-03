import { test, expect } from "@playwright/test";
import { flattenNavigation } from "../../src/app/navigation-tree";

// Full workflow fixtures live in each module's suite. This registry-driven check
// also covers empty/error states on every destination, including future modules.
for (const width of [320, 390, 768, 1024, 1440]) {
  test(`all registered sections contain their layout at ${width}px`, async ({
    page,
  }, info) => {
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
    const audited: string[] = [];
    for (const node of flattenNavigation()) {
      if (!node.destination || node.external) continue;
      audited.push(node.id);
      await test.step(node.id, async () => {
        await page.goto(`.${node.route}`, { waitUntil: "networkidle" });
        const workspace = page.locator(".workspace-content");
        await expect(workspace).toBeVisible();
        const overflow = await workspace.evaluate((el) => {
          const box = el.getBoundingClientRect();
          return {
            width: el.clientWidth,
            scroll: el.scrollWidth,
            right: box.right,
            viewport: innerWidth,
          };
        });
        if (["expenses", "providers", "createReceipt"].includes(node.id)) {
          await page.screenshot({
            path: info.outputPath(`${node.id}-${width}.png`),
          });
        }
        if (width === 320 || info.project.name === "mobile") {
          if (node.id === "home") {
            const smallControls = await page.locator(".global-bottom-bar > .bottom-actions button").evaluateAll(elements => elements.filter(el => el.getClientRects().length && (el.getBoundingClientRect().height < 44 || el.getBoundingClientRect().width < 44)).map(el => el.getAttribute("aria-label") || el.textContent));
            expect.soft(smallControls, "Global navigation touch targets").toEqual([]);
          }
          const undersized = await workspace
            .locator(
              'input:not([type="checkbox"]):not([type="radio"]):not([type="color"]):not([type="range"]), select, textarea',
            )
            .evaluateAll((elements) =>
              elements
                .filter(
                  (el) =>
                    el.getClientRects().length &&
                    Number.parseFloat(getComputedStyle(el).fontSize) < 16,
                )
                .map((el) => el.getAttribute("aria-label") || el.tagName),
            );
          expect
            .soft(
              undersized,
              `${node.id}: editable text must avoid iOS focus zoom`,
            )
            .toEqual([]);
        }
        expect
          .soft(overflow.scroll, `${node.id}: workspace horizontal overflow`)
          .toBeLessThanOrEqual(overflow.width + 1);
        expect
          .soft(overflow.right, `${node.id}: outside viewport`)
          .toBeLessThanOrEqual(overflow.viewport + 1);
        expect
          .soft(
            await page.evaluate(() => document.documentElement.scrollWidth),
            node.id,
          )
          .toBeLessThanOrEqual(width + 1);
      });
    }
    await info.attach("audited-sections", { body: JSON.stringify({ width, sections: audited }, null, 2), contentType: "application/json" });
    expect(errors).toEqual([]);
  });
}
