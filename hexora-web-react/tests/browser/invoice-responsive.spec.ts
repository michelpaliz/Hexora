import { test, expect, type Page } from "@playwright/test";

// Minimal one-page PDF; pdf.js reconstructs the missing cross-reference table.
const PDF = "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF";
const LONG = "Comunidad de Propietarios Residencial Jardines del Mediterráneo Fase II";

async function setup(page: Page, locale = "es") {
  const doc = (n: number) => ({
    _id: `i${n}`, groupId: "g1", clientId: "c1",
    clientName: n === 0 ? LONG : `Cliente ${n}`,
    status: "issued", invoiceNumber: `F-2026-00${n}`,
    issueDate: `2026-${n < 2 ? "12" : "11"}-0${n + 1}`, currency: "EUR",
    subtotal: 1000 * (n + 1), taxTotal: 210 * (n + 1), total: 1210 * (n + 1),
    paymentStatus: n === 0 ? "paid" : "unpaid", deliveryStatus: n === 1 ? "sent" : "not_sent",
    isLinked: n === 2, linkedEntriesCount: n === 2 ? 1 : 0, updatedAt: "2026-12-01",
    blocks: [{ type: "item", blockId: `l${n}`, description: "Mantenimiento", qty: 1, unitPrice: 1000, taxRate: 21, unit: "unit" }],
  });
  await page.addInitScript(() => {
    sessionStorage.setItem("hexora.react.session", JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }));
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/auth/profile") return route.fulfill({ json: { _id: "u1", userName: "tester" } });
    if (path === "/api/users/me/preferences") return route.fulfill({ json: { locale, navigationDisplayMode: "iconsOnly" } });
    if (path === "/api/groups/user/tester") return route.fulfill({ json: [{ _id: "g1", name: "Garden" }] });
    if (path.endsWith("/permissions")) return route.fulfill({ json: { groupId: "g1", currentUserRole: "owner", permissions: { canViewAllData: true, canManageBilling: true } } });
    if (path === "/api/invoices/group/g1") return route.fulfill({ json: [0, 1, 2, 3].map(doc) });
    const pdf = path.match(/^\/api\/invoices\/(i\d)\/pdf$/);
    if (pdf) return route.fulfill({ contentType: "application/pdf", body: PDF });
    const one = path.match(/^\/api\/invoices\/(i\d)$/);
    if (one) return route.fulfill({ json: doc(Number(one[1].slice(1))) });
    return route.fulfill({ status: 404, json: {} });
  });
  await page.goto("./invoices");
}
const noOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

for (const width of [320, 360, 390, 430]) test(`phone register at ${width}px uses document rows`, async ({ page }, testInfo) => {
  await page.setViewportSize({ width, height: 800 });
  await setup(page);
  const list = page.locator(".document-list");
  await expect(list).toBeVisible();
  await expect(page.locator(".invoice-body table")).toHaveCount(0);
  await expect(list.locator(".document-list-group")).toHaveText(["diciembre de 2026", "noviembre de 2026"]);
  const first = list.locator(".document-list-row").filter({ hasText: LONG });
  // Locale money, long client names wrap inside the row, touch targets ≥ 44px.
  await expect(first).toContainText("1210,00 €");
  expect((await first.boundingBox())!.width).toBeLessThanOrEqual(width);
  expect((await first.locator(".table-action-trigger").boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect((await first.locator(".document-list-open").boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(list.locator(".document-list-summary")).toContainText("Total");
  expect(await noOverflow(page)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath(`invoices-${width}.png`), fullPage: true });
});

test("tablet keeps rows; desktop keeps the full table", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await setup(page);
  await expect(page.locator(".document-list")).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator(".invoice-body table")).toBeVisible();
  await expect(page.locator(".document-list")).toHaveCount(0);
});

test("phone detail opens full width with a usable PDF preview", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page, "en");
  await page.locator(".document-list-open").filter({ hasText: "F-2026-001" }).click();
  const panel = page.getByRole("region", { name: "Document details" });
  await expect(panel).toBeVisible();
  expect((await panel.boundingBox())!.width).toBeGreaterThanOrEqual(388);
  await expect(page.locator(".document-list-row[data-selected]")).toContainText("F-2026-001");
  await panel.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(panel.locator(".hexora-pdf canvas").first()).toBeVisible();
  await expect(panel.locator(".hexora-pdf a[download]").first()).toHaveAttribute("download", "F-2026-001.pdf");
  await expect(panel.getByRole("button", { name: "Expand preview" }).first()).toBeAttached();
  for (const tab of await panel.locator(".detail-tabs button").all())
    expect((await tab.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await noOverflow(page)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("invoice-detail-pdf-390.png") });
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(page.locator(".document-list")).toBeVisible();
});

test("zoomed PDF pages pan with a mouse drag", async ({ page, isMobile }) => {
  test.skip(isMobile, "Touch devices keep native scrolling.");
  await setup(page, "en");
  await page.getByRole("button", { name: "F-2026-001", exact: true }).click();
  const panel = page.getByRole("region", { name: "Document details" });
  await panel.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(panel.locator(".hexora-pdf canvas").first()).toBeVisible();
  const zoomIn = panel.getByRole("button", { name: "Zoom in", exact: true });
  for (let i = 0; i < 6; i++) await zoomIn.click();
  const scroller = panel.locator(".hexora-pdf-scroll");
  await expect(scroller).toHaveAttribute("data-pannable", "true");
  const box = (await scroller.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 120, box.y + box.height / 2 - 80, { steps: 5 });
  await page.mouse.up();
  expect(await scroller.evaluate((el) => el.scrollLeft)).toBeGreaterThan(50);
  expect(await scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(30);
});

test("document rows respect reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setup(page);
  const row = page.locator(".document-list-row").first();
  await expect(row).toBeVisible();
  expect(await row.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");
});
