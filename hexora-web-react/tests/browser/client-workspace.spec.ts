import { test, expect, type Page } from "@playwright/test";
const errors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const found: string[] = [];
  errors.set(page, found);
  page.on("pageerror", (e) => found.push(e.message));
});
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));
async function setup(page: Page) {
  const requests: string[] = [];
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u", "g");
  });
  const clients = Array.from({ length: 51 }, (_, i) => ({
    id: `c${i}`,
    groupId: "g",
    name: `Client ${String(i).padStart(2, "0")}`,
    isActive: i % 2 === 0,
    contact: {
      email:
        i === 0
          ? "very.long.email.address.for.customer@example.com"
          : "client@example.com",
      phone: "123",
    },
    billing: { legalName: "Client Legal Name", taxId: "B12345" },
    documentTypes: ["receipt"],
  }));
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url()),
      path = url.pathname;
    requests.push(path + url.search);
    let data: unknown = {};
    if (path === "/api/auth/profile") data = { id: "u", userName: "tester" };
    else if (path === "/api/groups/user/tester")
      data = [{ id: "g", name: "One" }];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: "g",
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: true },
      };
    else if (path === "/api/users/me/preferences")
      data = { locale: "en", navigationDisplayMode: "iconsOnly" };
    else if (path === "/api/clients")
      data = clients
        .slice(Number(url.searchParams.get("skip") || 0))
        .filter((c) =>
          c.name
            .toLowerCase()
            .includes((url.searchParams.get("q") || "").toLowerCase()),
        );
    else if (path === "/api/invoices/d1")
      data = {
        id: "d1",
        groupId: "g",
        clientId: "c0",
        status: "issued",
        invoiceNumber: "INV-01",
        issueDate: "2026-12-01",
        total: 121,
        currency: "EUR",
      };
    else if (path.startsWith("/api/clients/")) {
      const client = clients.find((c) => path.endsWith("/" + c.id));
      if (client && route.request().method() === "PATCH")
        Object.assign(client, route.request().postDataJSON());
      data = client;
    } else if (
      path === "/api/invoices/group/g" ||
      path === "/api/receipts" ||
      path === "/api/presupuestos/group/g"
    )
      data = [
        {
          id: "d1",
          groupId: "g",
          clientId: "c0",
          status: "issued",
          invoiceNumber: "INV-01",
          receiptNumber: "REC-01",
          presupuestoNumber: "QUO-01",
          issueDate: "2026-12-01",
          total: 121,
          currency: "EUR",
        },
        {
          id: "d2",
          groupId: "g",
          clientId: "other",
          status: "issued",
          invoiceNumber: "PRIVATE-OTHER",
          total: 99,
        },
      ];
    await route.fulfill({ json: data });
  });
  await page.goto("./clients");
  await expect(
    page.getByRole("button", { name: "Client 00", exact: true }),
  ).toBeVisible();
  return requests;
}
function panel(page: Page) {
  return page.locator(".client-detail-panel, .client-detail-sheet[open]");
}
async function close(page: Page) {
  const back = page.getByRole("button", {
    name: "Back to clients",
    exact: true,
  });
  if (await back.isVisible()) await back.click();
  else
    await page
      .getByRole("button", { name: "Close details", exact: true })
      .click();
  await expect(panel(page)).toHaveCount(0);
}
test("client panel expands table, keeps scroll and supports desktop resizing", async ({
  page,
}, info) => {
  await setup(page);
  const scroller = page.locator(".clients-workspace .table-scroll");
  const before = await scroller.boundingBox();
  await page.getByRole("button", { name: "Client 00", exact: true }).click();
  await expect(
    panel(page).getByRole("heading", { name: "Client 00", exact: true }),
  ).toBeVisible();
  if (info.project.name === "desktop") {
    await page.screenshot({
      path: test.info().outputPath("client-desktop-master-detail.png"),
    });
    const rowHeight = (await page
      .locator(".clients-workspace tbody tr")
      .first()
      .boundingBox())!.height;
    expect(rowHeight).toBeGreaterThanOrEqual(36);
    expect(rowHeight).toBeLessThanOrEqual(42);
    const width = await panel(page).boundingBox();
    expect(width!.width).toBeCloseTo(360, 0);
    const separator = page.getByRole("separator", {
      name: "Detail panel width",
    });
    await separator.focus();
    await separator.press("ArrowLeft");
    await expect(separator).toHaveAttribute("aria-valuenow", "380");
    await scroller.evaluate((el) => {
      el.scrollTop = 120;
    });
    await page.getByRole("button", { name: "Client 05", exact: true }).click();
    await expect(
      panel(page).getByRole("heading", { name: "Client 05", exact: true }),
    ).toBeVisible();
    expect(await scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  }
  await close(page);
  expect((await scroller.boundingBox())!.width).toBeCloseTo(before!.width, 0);
  await expect(page.locator(".pagination")).toContainText("51 clients");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Client 50", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".pagination")).toContainText("51 clients");
});
test("client relationship tabs reuse scoped records, allow keyboard navigation and preserve preferences", async ({
  page,
}) => {
  const requests = await setup(page);
  await page.getByRole("button", { name: "Client 00", exact: true }).click();
  await expect(panel(page)).toContainText("Allowed documents: Receipts");
  await panel(page).getByRole("tab", { name: "Details", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(
    panel(page).getByRole("tab", { name: "Invoices", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(panel(page).getByText("INV-01", { exact: true })).toBeVisible();
  await expect(
    panel(page).getByText("PRIVATE-OTHER", { exact: true }),
  ).toHaveCount(0);
  await panel(page).getByRole("button").filter({ hasText: "INV-01" }).click();
  await expect(page.locator(".document-drawer")).toBeVisible();
  await expect(page.locator(".document-drawer")).toContainText("INV-01");
  await page.keyboard.press("Escape");
  await expect(page.locator(".document-drawer")).toHaveCount(0);
  await expect(panel(page)).toBeVisible();
  await panel(page).getByRole("tab", { name: "Receipts", exact: true }).click();
  await expect
    .poll(() =>
      requests.some(
        (path) => path.includes("/receipts?") && path.includes("clientId=c0"),
      ),
    )
    .toBe(true);
  await expect(
    panel(page).getByRole("button", { name: "Create invoice", exact: true }),
  ).toHaveCount(0);
});
test("context menu edits in place and full-screen detail avoids narrow overflow", async ({
  page,
}, info) => {
  await setup(page);
  await page
    .getByRole("button", { name: "More actions: Client 00", exact: true })
    .click();
  await page
    .getByRole("menuitem", { name: "Edit client", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Edit client", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("dialog", { name: "Edit client", exact: true })
    .getByRole("button", { name: "Close details", exact: true })
    .click();
  await page.getByRole("button", { name: "Client 00", exact: true }).click();
  for (const width of [320, 360, 375, 390, 414, 430, 800, 1024]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(
      page.getByRole("dialog", { name: "Client 00", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(
      await panel(page).evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
  }
  await page.screenshot({
    path: test.info().outputPath(`client-panel-${info.project.name}.png`),
  });
  await close(page);
  await expect(
    page.getByRole("button", { name: "Client 00", exact: true }),
  ).toBeVisible();
});
test("copy actions confirm clipboard outcomes through global feedback", async ({
  page,
}) => {
  await setup(page);
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (value: string) => {
          (window as any).copied = value;
        },
      },
    }),
  );
  await page.getByRole("button", { name: "Client 00", exact: true }).click();
  await panel(page)
    .getByRole("button", { name: "Copy Email", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => (window as any).copied))
    .toBe("very.long.email.address.for.customer@example.com");
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          throw Error("denied");
        },
      },
    }),
  );
  await panel(page)
    .getByRole("button", { name: "Copy Tax ID", exact: true })
    .click();
  await expect(
    page
      .getByRole("region", { name: "Notifications" })
      .getByText("Could not copy. Select the text and copy it manually.", {
        exact: true,
      }),
  ).toBeVisible();
});

test("editing retains the current list page, search and scroll", async ({
  page,
}, info) => {
  await setup(page);
  const search = page.getByRole("textbox", { name: /^Search by name/ });
  await search.fill("Client");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Client 50", exact: true }).click();
  await panel(page)
    .getByRole("button", { name: "Edit client", exact: true })
    .click();
  const editor = page.getByRole("dialog", { name: "Edit client", exact: true });
  await editor.getByLabel("Phone", { exact: true }).fill("456");
  await editor
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(editor).toHaveCount(0);
  await expect(panel(page)).toContainText("456");
  await close(page);
  await expect(search).toHaveValue("Client");
  await expect(page.locator(".pagination")).toContainText("Page 2");
  await page.getByRole("button", { name: "Previous", exact: true }).click();
  if (info.project.name === "desktop") {
    const scroller = page.locator(".clients-workspace .table-scroll");
    await scroller.evaluate((el) => {
      el.scrollTop = 120;
    });
    await page.getByRole("button", { name: "Client 05", exact: true }).click();
    const scroll = await scroller.evaluate((el) => el.scrollTop);
    await panel(page)
      .getByRole("button", { name: "Edit client", exact: true })
      .click();
    await editor.getByLabel("Phone", { exact: true }).fill("789");
    await editor
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await expect(editor).toHaveCount(0);
    expect(await scroller.evaluate((el) => el.scrollTop)).toBe(scroll);
  }
});
