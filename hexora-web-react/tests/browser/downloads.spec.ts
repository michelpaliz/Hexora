import { test, expect, type Page } from "@playwright/test";

const pdf = Buffer.from("%PDF-1.4\n%fixture\n");
type Job = Record<string, unknown>;

async function setup(page: Page, initial: Job[]) {
  const state = {
    jobs: initial,
    listCalls: 0,
    fileAuth: [] as (string | undefined)[],
    externalAuth: [] as (string | undefined)[],
    failFile: false,
  };
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  // Count completed list requests: startup may cancel and re-issue one.
  page.on("requestfinished", (request) => {
    if (new URL(request.url()).pathname === "/api/downloads") state.listCalls++;
  });
  await page.route("https://files.blob.test/**", async (route) => {
    state.externalAuth.push(route.request().headers().authorization);
    await route.fulfill({ contentType: "application/pdf", body: pdf, headers: { "access-control-allow-origin": "*" } });
  });
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    let data: unknown;
    if (path === "/api/auth/profile") data = { _id: "u1", userName: "tester", name: "Tester" };
    else if (path === "/api/users/me/preferences")
      data = { locale: "es", themeMode: "light", navigationDisplayMode: "iconsOnly" };
    else if (path === "/api/groups/user/tester") data = [{ _id: "g1", name: "Garden business" }];
    else if (path.endsWith("/permissions"))
      data = { groupId: "g1", currentUserRole: "owner", permissions: { canViewAllData: true, canManageBilling: true } };
    else if (path === "/api/downloads") {
      expect(url.searchParams.get("groupId")).toBe("g1");
      expect(url.searchParams.get("mine")).toBe("true");
      data = { jobs: state.jobs };
    } else if (path.startsWith("/api/downloads/") && path.endsWith("/file")) {
      state.fileAuth.push(route.request().headers().authorization);
      if (state.failFile) return route.fulfill({ status: 410, json: { message: "Expired" } });
      return route.fulfill({ contentType: "application/pdf", body: pdf });
    } else return route.fulfill({ status: 404, json: {} });
    return route.fulfill({ json: data });
  });
  return state;
}
const job = (id: string, patch: Job = {}): Job => ({
  id, groupId: "g1", jobType: "invoice_pdf", status: "ready", canDownload: true,
  fileName: `${id}.pdf`, mimeType: "application/pdf",
  createdAt: "2026-12-03T10:00:00Z", completedAt: "2026-12-03T10:01:00Z", ...patch,
});
const openPanel = async (page: Page) => {
  await page.locator("#bottom-downloads").click();
  const panel = page.getByRole("dialog", { name: "Descargas" });
  await expect(panel).toBeVisible();
  return panel;
};

test("lists the business's generated files and downloads them with authentication", async ({ page }, info) => {
  const state = await setup(page, [
    job("j1", { params: { invoiceNumber: "F-0012" } }),
    job("j2", { jobType: "invoice_vat_audit_excel", fileName: "iva.xlsx", mimeType: "", status: "processing", canDownload: false, completedAt: null }),
    job("j3", { jobType: "custom_report", status: "failed", canDownload: false, errorMessage: "Timeout" }),
    job("j4", { status: "expired", canDownload: false }),
    job("other", { groupId: "g2" }),
  ]);
  await page.goto("./home");
  const panel = await openPanel(page);
  await expect(panel).not.toContainText("Esta función sigue en Hexora actual");
  const rows = panel.locator(".downloads-row");
  await expect(rows).toHaveCount(4); // the other business's job never appears
  await expect(rows.nth(0)).toContainText("Factura F-0012");
  await expect(rows.nth(0)).toContainText("PDF · Listo");
  await expect(panel.getByText("Auditoría de IVA de facturas")).toBeVisible();
  await expect(panel).toContainText("XLSX · Procesando");
  await expect(panel).toContainText("Informe personalizado");
  await expect(panel.locator('.downloads-row[data-status="failed"] small')).toContainText("Error");
  await expect(panel.getByRole("button", { name: /: Caducado$/ })).toBeDisabled();
  await expect(panel.getByRole("button", { name: /: Procesando$/ })).toBeDisabled();
  // Nothing in the panel may overflow the popover (actions stay reachable).
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  const popover = (await panel.boundingBox())!;
  for (const control of [panel.getByRole("button", { name: "Cerrar" }), panel.getByRole("button", { name: "Descargar Factura F-0012" })]) {
    const box = (await control.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(popover.x + popover.width);
  }
  await page.waitForTimeout(300); // let the popover entrance finish
  await page.screenshot({ path: info.outputPath("downloads-panel.png") });

  const download = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Descargar Factura F-0012" }).click();
  expect((await download).suggestedFilename()).toBe("j1.pdf");
  expect(state.fileAuth).toEqual(["Bearer fixture"]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("external storage links are fetched without the API token", async ({ page }) => {
  const state = await setup(page, [job("ext", { downloadUrl: "https://files.blob.test/ext.pdf?sig=fixture" })]);
  await page.goto("./home");
  const panel = await openPanel(page);
  const download = page.waitForEvent("download");
  await panel.getByRole("button", { name: /^Descargar / }).click();
  expect((await download).suggestedFilename()).toBe("ext.pdf");
  expect(state.externalAuth).toEqual([undefined]);
  expect(state.fileAuth).toEqual([]);
});

test("polls only while jobs run and badges files that become ready", async ({ page }) => {
  await page.clock.install();
  const state = await setup(page, [job("slow", { status: "processing", canDownload: false })]);
  await page.goto("./home");
  const button = page.locator("#bottom-downloads");
  await expect(button).toHaveAttribute("data-active", "true");
  await expect(button).toHaveAccessibleName(/1 en preparación/);
  await expect.poll(() => state.listCalls).toBe(1);
  state.jobs = [job("slow")];
  await page.clock.fastForward(12_500);
  await expect.poll(() => state.listCalls).toBe(2);
  await expect(button.locator(".bottom-downloads-badge")).toHaveText("1");
  await expect(button).toHaveAccessibleName(/1 listas/);
  await expect(button).not.toHaveAttribute("data-active", "true");
  // Nothing is running any more: polling stops.
  await page.clock.fastForward(30_000);
  expect(state.listCalls).toBe(2);
  await openPanel(page);
  await expect(button.locator(".bottom-downloads-badge")).toHaveCount(0);
});

test("download failures report clearly with a retry, and long lists expand", async ({ page }) => {
  const state = await setup(page, Array.from({ length: 7 }, (_, i) => job(`f${i}`, { params: { invoiceNumber: `F-${i}` } })));
  state.failFile = true;
  await page.goto("./home");
  const panel = await openPanel(page);
  await expect(panel.locator(".downloads-row")).toHaveCount(5);
  await panel.getByRole("button", { name: "Ver todas las descargas (7)" }).click();
  await expect(panel.locator(".downloads-row")).toHaveCount(7);
  await panel.getByRole("button", { name: "Descargar Factura F-0" }).click();
  const toast = page.getByRole("region", { name: "Avisos" }).locator('.toast[data-kind="error"]');
  await expect(toast).toContainText("No se pudo descargar el archivo");
  state.failFile = false;
  const download = page.waitForEvent("download");
  await toast.getByRole("button", { name: "Reintentar" }).click();
  expect((await download).suggestedFilename()).toBe("f0.pdf");
});
