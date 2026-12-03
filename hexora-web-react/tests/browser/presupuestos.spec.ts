import { test, expect, type Page } from "@playwright/test";
async function fixture(page: Page, denied = false) {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    let data: unknown;
    if (url.pathname.startsWith("/api/presupuestos/group/")) {
      const groupId = url.pathname.split("/").at(-1);
      data = Array.from({ length: 60 }, (_, i) => ({ _id: `${groupId}-${i}`, groupId, presupuestoNumber: `Q-${i}`, clientName: `${groupId} client ${i}`, status: i % 2 ? "issued" : "draft", currency: "EUR", totals: { subtotal: 100, taxTotal: 21, total: 121 } }));
    } else if (url.pathname.includes("/presupuestos/") && url.pathname.includes("/pdf")) {
      await route.fulfill({ contentType: "application/pdf", body: "%PDF-1.4 fixture" }); return;
    } else if (/^\/api\/presupuestos\/business[12]-\d+$/.test(url.pathname)) {
      const id = url.pathname.split("/").at(-1)!; const [groupId, index] = id.split("-"); const i = Number(index);
      data = { _id: id, groupId, presupuestoNumber: `Q-${i}`, clientName: `${groupId} client ${i}`, status: i % 2 ? "issued" : "draft", currency: "EUR", totals: { subtotal: 100, taxTotal: 21, total: 121 } };
    } else if (url.pathname === "/api/auth/login")
      data = { accessToken: "test-access", refreshToken: "test-refresh" };
    else if (url.pathname === "/api/auth/profile")
      data = { _id: "user1", userName: "test", name: "Test User" };
    else if (url.pathname === "/api/users/me/preferences")
      data = {
        navigationDisplayMode: "automatic",
        themeMode: "light",
        locale: "en",
      };
    else if (url.pathname === "/api/groups/user/test")
      data = [
        { _id: "business1", name: "Business One" },
        { _id: "business2", name: "Business Two" },
      ];
    else if (url.pathname.endsWith("/permissions"))
      data = {
        groupId: url.pathname.split("/")[3],
        currentUserRole: denied ? "member" : "owner",
        permissions: { canViewAllData: !denied, canManageBilling: !denied },
      };
    else if (url.pathname === "/api/agenda/work") {
      const groupId = url.searchParams.get("groupId");
      const from = new Date(url.searchParams.get("from")!);
      const skip = Number(url.searchParams.get("skip"));
      const items = Array.from({ length: 55 }, (_, i) => ({
        _id: "recurring-base",
        id: `${groupId}-occurrence-${i}`,
        groupId,
        title: `${groupId} event ${i}`,
        description: "Event description",
        startDate: new Date(from.getTime() + i * 3600000).toISOString(),
        endDate: new Date(from.getTime() + (i + 1) * 3600000).toISOString(),
      }));
      data = {
        items: items.slice(skip, skip + 50),
        total: items.length,
        hasMore: skip + 50 < items.length,
      };
    } else if (url.pathname === "/api/services") {
      const groupId = url.searchParams.get("groupId");
      const q = url.searchParams.get("q") || "";
      const active = url.searchParams.get("active");
      const skip = Number(url.searchParams.get("skip"));
      const items = Array.from({ length: 60 }, (_, index) => ({
        _id: `${groupId}-service-${index}`,
        groupId,
        name: `${groupId} service ${String(index).padStart(2, "0")}`,
        isActive: index % 2 === 0,
        defaultMinutes: index === 0 ? null : 90,
        workEnvironment: "outdoor",
        weatherSensitive: true,
      })).filter(
        (service) =>
          service.name.startsWith(q) &&
          (active === null || String(service.isActive) === active),
      );
      data = {
        items: items.slice(skip, skip + 50),
        total: items.length,
        limit: 50,
        skip,
        hasMore: skip + 50 < items.length,
      };
    } else if (url.pathname === "/api/clients") {
      const groupId = url.searchParams.get("groupId");
      const search = url.searchParams.get("q") || "";
      const active = url.searchParams.get("active");
      const skip = Number(url.searchParams.get("skip"));
      data = Array.from({ length: 60 }, (_, index) => ({
        _id: `${groupId}-client-${index}`,
        groupId,
        name: `${groupId} client ${String(index).padStart(2, "0")}`,
        isActive: index % 2 === 0,
        contact: { email: null, phone: null },
        billing: { legalName: `Legal ${index}`, taxId: null },
      }))
        .filter(
          (client) =>
            client.name.includes(search) &&
            (active === null || String(client.isActive) === active),
        )
        .slice(skip, skip + 51);
    } else if (url.pathname === "/api/providers") {
      const groupId = url.searchParams.get("groupId");
      data = Array.from({ length: 60 }, (_, index) => ({
        _id: `${groupId}-provider-${index}`,
        groupId,
        name: `${groupId} provider ${String(index).padStart(2, "0")}`,
        email: null,
        phone: null,
        taxId: null,
        address: { street: `Calle ${index}`, city: "Madrid" },
      }));
    } else if (url.pathname.startsWith("/api/invoices/group/")) {
      const groupId = url.pathname.split("/").pop();
      data = Array.from({ length: 60 }, (_, index) => ({
        _id: `${groupId}-${index}`,
        groupId,
        invoiceNumber: index === 0 ? null : `${index + 1}-26`,
        clientName:
          groupId === "business1"
            ? `First client ${index}`
            : `Second client ${index}`,
        status: index % 2 ? "issued" : "draft",
        paymentStatus: "unpaid",
        currency: "EUR",
        issueDate: "2026-11-28T12:00:00Z",
        totals: { total: 121, subtotal: 100, taxTotal: 21 },
      }));
    } else {
      await route.fulfill({
        status: 404,
        json: { message: "Unexpected endpoint" },
      });
      return;
    }
    await route.fulfill({ json: data });
  });
  await page.goto("./");
  await page.getByLabel("Email", { exact: true }).fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.locator(".welcome-business-open").first().click();
  await expect(
    page.locator(".business-home"),
  ).toBeVisible();
}
test("quotations browse, paginate, retain filters, download PDFs and isolate businesses", async ({ page }) => {
  await fixture(page);
  await page.goto("./presupuestos");
  await page.getByRole("button", { name: "Q-0", exact: true }).click();
  await expect(page.getByRole("region", { name: "Document details" })).toContainText("business1 client 0");
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  if (!await page.getByRole("link", {name:"Download PDF",exact:true}).isVisible()) {
    await page.getByLabel("More PDF actions", {exact:true}).click();
  }
  const downloaded = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download PDF", exact: true }).click();
  expect((await downloaded).suggestedFilename()).toBe("Q-0.pdf");
  await page.getByRole("button", { name: "Close details", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("button", { name: "Q-50", exact: true })).toBeVisible();
  await page.getByLabel("Search quotation number or client…").fill("Q-59");
  await expect(page.getByRole("button", { name: "Q-59", exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page.getByRole("tab", { name: "Quotations", exact: true }).click();
  await expect(page.getByLabel("Search quotation number or client…")).toHaveValue("Q-59");
  await page.getByLabel("Status", { exact: true }).selectOption("draft");
  await expect(page.getByText("No quotations match these filters.")).toBeVisible();
  await page.getByLabel("Business", { exact: true }).selectOption("business2");
  await expect(page.getByLabel("Business", { exact: true })).toHaveValue("business2");
  await page.goto("./presupuestos");
  await expect(page.getByText("business2 client 0", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Search quotation number or client…")).toHaveValue("");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Quotations", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test("quotation direct links fail closed without requesting documents", async ({ page }) => {
  await fixture(page, true);
  const requests: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/api/presupuestos")) requests.push(r.url()); });
  await page.goto("./presupuestos");
  await expect(page.getByText("You do not have permission to view data for this business.")).toBeVisible();
  expect(requests).toEqual([]);
});

test("quotation errors recover and Spanish dark mode remains usable", async ({ page }) => {
  await fixture(page);
  let fail = true;
  await page.route("**/api/presupuestos/group/**", async (route) => {
    if (fail) await route.fulfill({ status: 403, json: { message: "Forbidden" } });
    else await route.fulfill({ json: [{ id: "q", groupId: "business1", status: "draft", clientName: "Client" }] });
  });
  await page.goto("./presupuestos");
  await expect(page.getByText("You do not have permission to view data for this business.")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.getByRole("button", { name: "Drafts", exact: true })).toBeVisible();
  await page.route("**/api/users/me/preferences", route=>route.fulfill({json:{locale:"es",themeMode:"dark",navigationDisplayMode:"automatic"}}));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Presupuestos", exact: true })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
