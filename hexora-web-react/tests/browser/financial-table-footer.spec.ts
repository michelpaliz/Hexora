import { test, expect, type Page } from "@playwright/test";

async function setup(page: Page, locale: "en" | "es") {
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
    if (path === "/api/auth/profile") data = { _id: "u1", userName: "tester" };
    else if (path === "/api/users/me/preferences")
      data = {
        locale,
        themeMode: locale === "es" ? "dark" : "light",
        navigationDisplayMode: "iconsOnly",
      };
    else if (path === "/api/groups/user/tester")
      data = [{ _id: "g1", name: "Garden" }];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: true },
      };
    else if (path === "/api/invoices/group/g1")
      data = Array.from({ length: 65 }, (_, i) => ({
        _id: `i${i}`,
        groupId: "g1",
        invoiceNumber: `INV-${i}`,
        clientName: i < 55 ? "Keep" : "Other",
        status: "issued",
        issueDate: "2026-12-01",
        currency: "EUR",
        subtotal: 100,
        taxTotal: 21,
        total: 121,
      }));
    else return route.fulfill({ status: 404, json: {} });
    return route.fulfill({ json: data });
  });
  await page.goto("./invoices");
  await expect(page.locator("tfoot")).toBeVisible();
}
async function checkAlignment(page: Page) {
  for (const id of ["subtotal", "taxTotal", "total", "actions"]) {
    const geometry = await page
      .locator("table.data-table")
      .evaluate((table, id) => {
        const head = table.querySelector(`thead [data-column="${id}"]`)!;
        const body = table.querySelector(`tbody td[data-column="${id}"]`)!;
        const foot = table.querySelector(`tfoot td[data-column="${id}"]`)!;
        const rect = (el: Element) => ({
          left: el.getBoundingClientRect().left,
          right: el.getBoundingClientRect().right,
          width: el.getBoundingClientRect().width,
        });
        const style = (el: Element) => ({
          left: getComputedStyle(el).paddingLeft,
          right: getComputedStyle(el).paddingRight,
          align: getComputedStyle(el).textAlign,
          digits: getComputedStyle(el).fontVariantNumeric,
        });
        return {
          head: rect(head),
          body: rect(body),
          foot: rect(foot),
          bodyStyle: style(body),
          footStyle: style(foot),
        };
      }, id);
    expect(Math.abs(geometry.head.left - geometry.foot.left)).toBeLessThan(1);
    expect(Math.abs(geometry.body.right - geometry.foot.right)).toBeLessThan(1);
    expect(Math.abs(geometry.body.width - geometry.foot.width)).toBeLessThan(1);
    expect(geometry.footStyle).toEqual(geometry.bodyStyle);
  }
}
for (const locale of ["en", "es"] as const)
  test(`native totals stay aligned, sticky and filtered across pagination: ${locale}`, async ({
    page,
  }) => {
    await setup(page, locale);
    const footer = page.locator("tfoot");
    const money = (value: number) =>
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency: "EUR",
      }).format(value);
    await expect(footer.locator('[data-column="subtotal"]')).toHaveText(
      money(6500),
    );
    await expect(footer.locator('[data-column="taxTotal"]')).toHaveText(
      money(1365),
    );
    await expect(footer.locator('[data-column="total"]')).toHaveText(
      money(7865),
    );
    await expect(footer.locator("th")).toHaveText(
      locale === "es" ? "Totales filtrados" : "Filtered totals",
    );
    await expect(page.locator(".invoice-results > .summary")).toHaveCount(0);
    for (const width of [1600, 1100, 768, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      await checkAlignment(page);
      await page.locator(".table-scroll").evaluate((el) => {
        el.scrollLeft = el.scrollWidth;
        el.scrollTop = 500;
      });
      await checkAlignment(page);
      const bounds = await footer.evaluate((el) => {
        const scroll = el.closest(".table-scroll")!;
        return {
          top: el.getBoundingClientRect().top,
          bottom: el.getBoundingClientRect().bottom,
          height: el.getBoundingClientRect().height,
          scrollTop: scroll.getBoundingClientRect().top,
          scrollBottom: scroll.getBoundingClientRect().bottom,
        };
      });
      expect(bounds.height).toBeGreaterThanOrEqual(40);
      expect(bounds.height).toBeLessThanOrEqual(44);
      expect(bounds.top).toBeGreaterThan(bounds.scrollTop);
      expect(bounds.bottom).toBeLessThanOrEqual(bounds.scrollBottom + 1);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    const toggle = page.getByRole("button", {
      name: locale === "es" ? "Expandir menú" : "Expand menu",
      exact: true,
    });
    if (await toggle.count()) {
      await toggle.click();
      await checkAlignment(page);
    }
    await page
      .locator('thead [data-column="clientName"]')
      .evaluate((el) => ((el as HTMLElement).style.width = "420px"));
    await checkAlignment(page);
    await page
      .locator('thead [data-column="clientName"]')
      .evaluate((el) => (el as HTMLElement).style.removeProperty("width"));
    await expect(page.locator(".pagination")).toBeVisible();
    const order = await page
      .locator(".pagination")
      .evaluate(
        (el) =>
          el.getBoundingClientRect().top >=
          document.querySelector("tfoot")!.getBoundingClientRect().bottom,
      );
    expect(order).toBe(true);
    await page
      .getByRole("button", {
        name: locale === "es" ? "Siguiente" : "Next",
        exact: true,
      })
      .click();
    await expect(page.locator("tbody tr[aria-selected]")).toHaveCount(15);
    await expect(footer.locator('[data-column="total"]')).toHaveText(
      money(7865),
    );
    await page.locator(".invoice-toolbar .search input").fill("Keep");
    await expect(footer.locator('[data-column="total"]')).toHaveText(
      money(6655),
    );
    await checkAlignment(page);
    await page
      .locator("tbody tr[aria-selected] .row-link")
      .first()
      .click({ modifiers: ["Meta"] });
    await expect(page.locator('tbody tr[aria-selected="true"]')).toHaveCount(1);
    await expect(footer.locator('[data-column="total"]')).toHaveText(
      money(6655),
    );
    await page.locator(".table-scroll").evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
    });
    await page
      .locator(".table-scroll")
      .screenshot({
        path: test.info().outputPath(`integrated-totals-${locale}.png`),
      });
    await page
      .locator(".invoice-toolbar .search input")
      .fill("nothing matches");
    await expect(footer).toHaveCount(0);
  });

test("footer keeps currencies separate and discloses incomplete totals", async ({
  page,
}) => {
  await setup(page, "en");
  await page.route("**/api/invoices/group/g1", (route) =>
    route.fulfill({
      json: [
        {
          _id: "e",
          groupId: "g1",
          invoiceNumber: "E",
          status: "issued",
          currency: "EUR",
          subtotal: 100,
          taxTotal: 21,
          total: 121,
        },
        {
          _id: "u",
          groupId: "g1",
          invoiceNumber: "U",
          status: "issued",
          currency: "USD",
          subtotal: 200,
          taxTotal: null,
          total: 200,
        },
        {
          _id: "x",
          groupId: "g1",
          invoiceNumber: "X",
          status: "issued",
          total: 99,
        },
      ],
    }),
  );
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  const footer = page.locator("tfoot");
  await expect(footer.locator("tr")).toHaveCount(2);
  await expect(footer.locator('[data-column="total"]')).toHaveText([
    "$200.00",
    "€121.00",
  ]);
  await expect(footer.locator(".financial-footer-note")).not.toBeEmpty();
  await checkAlignment(page);
});
