import { answerConfirmation } from "./confirmation-test";
import { test, expect, type Page } from "@playwright/test";

/** One-page PDF whose text names the requested layout, so tests can tell which
 *  preview response is on screen. */
function samplePdf(label: string) {
  const stream = `BT /F1 24 Tf 72 700 Td (Sample ${label}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((value, i) => {
    offsets.push(body.length);
    body += `${i + 1} 0 obj\n${value}\nendobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const n of offsets) body += `${String(n).padStart(10, "0")} 00000 n \n`;
  return `${body}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
}

async function setup(
  page: Page,
  options: { bill?: boolean; es?: boolean; dark?: boolean; slow?: string; failSave?: boolean } = {},
) {
  let profile: Record<string, unknown> = {
    groupId: "g1",
    legalName: "Garden SL",
    taxId: "B12345678",
    addressStreet: "Main 5",
    addressCity: "Denia",
    addressCountry: "España",
    logoUrl: "https://fixture.blob.core.windows.net/logo.png",
    currency: "EUR",
    vatRate: 21,
    language: "es",
    invoiceLayout: "modern",
    invoiceAccentColor: "#224466",
    documentFontFamily: "Lato",
    documentFontScale: 1.1,
    iban: "ES123",
  };
  const previews: Record<string, unknown>[] = [];
  const saves: Record<string, unknown>[] = [];
  let failSave = !!options.failSave;
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("https://fixture.blob.core.windows.net/**", (route) =>
    route.fulfill({
      contentType: "image/png",
      body: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0AAAAABJRU5ErkJggg==",
        "base64",
      ),
    }),
  );
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname,
      method = route.request().method();
    if (path.endsWith("/invoice-design/preview")) {
      const body = route.request().postDataJSON();
      previews.push(body);
      if (options.slow && body.layout === options.slow)
        await new Promise((resolve) => setTimeout(resolve, 1500));
      return route.fulfill({
        contentType: "application/pdf",
        body: samplePdf(`${body.layout} ${body.accentColor}`),
      });
    }
    if (method !== "GET") {
      if (path === "/api/billing-profiles") {
        const body = route.request().postDataJSON();
        saves.push(body);
        if (failSave) return route.fulfill({ status: 422, json: { message: "fixture" } });
        profile = { ...profile, ...body };
        return route.fulfill({ json: profile });
      }
      return route.fulfill({ status: 404, json: {} });
    }
    let data: unknown;
    if (path === "/api/auth/profile")
      data = { _id: "u1", userName: "tester", name: "Tester" };
    else if (path === "/api/users/me/preferences")
      data = { locale: options.es ? "es" : "en", themeMode: options.dark ? "dark" : "light" };
    else if (path === "/api/groups/user/tester")
      data = [{ _id: "g1", name: "Garden business", userRoles: { u1: "owner" }, userIds: ["u1"] }];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: options.bill !== false },
      };
    else if (path === "/api/groups/g1")
      data = { _id: "g1", name: "Garden business", userRoles: { u1: "owner" }, userIds: ["u1"] };
    else if (path === "/api/billing-profiles/group/g1") data = profile;
    else if (path.includes("/private-documents")) data = { documents: [], total: 0 };
    else return route.fulfill({ status: 404, json: {} });
    return route.fulfill({ json: data });
  });
  return {
    previews,
    saves,
    profile: () => profile,
    setFailSave: (value: boolean) => {
      failSave = value;
    },
  };
}

const design = (page: Page) => page.locator("section.document-design");
const noHorizontalScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

test("document design previews unsaved changes, saves only design fields and persists", async ({
  page,
}, info) => {
  const f = await setup(page);
  await page.goto("./settings?section=documents");
  await expect(page.getByRole("tab", { name: "Documents", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tab", { name: "Design", exact: true })).toHaveAttribute("aria-selected", "true");
  const d = design(page);
  await expect(d.getByRole("heading", { name: "Document design" })).toBeVisible();
  await expect(d).toContainText("These settings are shared with the business's members.");
  await expect(d.getByRole("radio", { name: /Modern/ })).toBeChecked();
  await expect(d.locator(".document-design-status")).toContainText("No changes");
  await expect(d.getByRole("button", { name: "Save changes" })).toBeDisabled();
  // Saved values produce the first preview; nothing is written.
  await expect.poll(() => f.previews.length).toBeGreaterThan(0);
  expect(f.previews[0]).toMatchObject({ layout: "modern", accentColor: "#224466", fontFamily: "Lato", fontScale: 1.1, language: "es" });

  const split = (await d.locator(".document-design-layout").getAttribute("data-layout")) === "split";
  if (!split) await d.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(d.locator(".document-design-pdf")).toContainText("Sample modern #224466");
  if (!split) await d.getByRole("button", { name: "Settings", exact: true }).click();

  // Unsaved changes update the preview without saving.
  await d.locator("label", { hasText: "Compact" }).click();
  await d.getByLabel("Custom colour").fill("#1d4ed8");
  await d.locator("label.document-design-segment", { hasText: "Inter" }).click();
  await d.locator("label.document-design-segment", { hasText: "120%" }).click();
  await expect(d.locator(".document-design-status")).toContainText("Unsaved changes");
  await expect
    .poll(() => f.previews.at(-1))
    .toMatchObject({ layout: "compact", accentColor: "#1D4ED8", fontFamily: "Inter", fontScale: 1.2 });
  expect(f.saves).toHaveLength(0);

  if (split) {
    await expect(d.locator(".document-design-pdf")).toContainText("Sample compact #1D4ED8");
    // Desktop: controls ≈35–40%, preview ≈60–65%; footer stays in the viewport.
    const g = await page.evaluate(() => {
      const r = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      return { list: r(".document-design-layout > .master-detail-list").width, detail: r(".document-design-layout > .master-detail-detail").width, footer: r(".document-design-footer").bottom, preview: r(".document-design-preview").height, vh: innerHeight };
    });
    const share = g.list / (g.list + g.detail);
    expect(share).toBeGreaterThan(0.34);
    expect(share).toBeLessThan(0.41);
    expect(g.footer).toBeLessThanOrEqual(g.vh);
    expect(g.preview).toBeGreaterThan(g.vh * 0.5);
    await page.screenshot({ path: info.outputPath("document-design-desktop.png") });
  } else {
    // Narrow: switching views keeps the edits.
    await d.getByRole("button", { name: "Preview", exact: true }).click();
    await expect(d.locator(".document-design-controls")).toBeHidden();
    await expect(d.locator(".document-design-pdf")).toContainText("Sample compact #1D4ED8");
    await page.screenshot({ path: info.outputPath("document-design-mobile-preview.png") });
    await d.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(d.getByRole("radio", { name: /Compact/ })).toBeChecked();
    await expect(d.locator(".document-design-footer")).toBeInViewport();
  }

  // Invalid HEX blocks saving and the preview request.
  const hex = d.getByRole("textbox", { name: "HEX" });
  const before = f.previews.length;
  await hex.fill("#12");
  await expect(d.getByRole("alert")).toContainText("6 hexadecimal digits");
  await expect(d.getByRole("button", { name: "Save changes" })).toBeDisabled();
  await page.waitForTimeout(600);
  expect(f.previews.length).toBe(before);
  await hex.fill("1d4ed8");
  await expect(hex).toHaveValue("#1d4ed8");

  await d.getByRole("button", { name: "Save changes" }).click();
  await expect(d.locator(".document-design-status")).toContainText("Changes saved");
  expect(f.saves).toHaveLength(1);
  // Only design fields change; fiscal and payment data are preserved.
  expect(f.saves[0]).toMatchObject({
    invoiceLayout: "compact",
    invoiceAccentColor: "#1d4ed8",
    documentFontFamily: "Inter",
    documentFontScale: 1.2,
    legalName: "Garden SL",
    taxId: "B12345678",
    iban: "ES123",
    vatRate: 21,
  });
  await expect(d.getByRole("button", { name: "Save changes" })).toBeDisabled();
  expect(await noHorizontalScroll(page)).toBe(true);

  await page.reload();
  await expect(design(page).getByRole("radio", { name: /Compact/ })).toBeChecked();
  await expect(design(page).locator(".document-design-status")).toContainText("No changes");
});

test("a stale preview response never replaces a newer one", async ({ page }) => {
  const f = await setup(page, { slow: "classic" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("./settings?section=documents&view=design");
  const d = design(page);
  await expect(d.locator(".document-design-pdf")).toContainText("Sample modern");
  await d.locator("label", { hasText: "Classic" }).click();
  await expect.poll(() => f.previews.at(-1)?.layout).toBe("classic");
  await d.locator("label", { hasText: "Compact" }).click();
  await expect(d.locator(".document-design-pdf")).toContainText("Sample compact");
  await page.waitForTimeout(1800);
  await expect(d.locator(".document-design-pdf")).toContainText("Sample compact");
  await expect(d.locator(".document-design-pdf")).not.toContainText("Sample classic");
});

test("failed saves keep edits; leaving with unsaved changes asks first", async ({ page }) => {
  const f = await setup(page, { failSave: true });
  await page.goto("./settings?section=documents");
  const d = design(page);
  await d.locator("label", { hasText: "Classic" }).click();
  await d.getByRole("button", { name: "Save changes" }).click();
  await expect(d.locator(".document-design-status")).toContainText("Changes could not be saved");
  await expect(d.getByRole("radio", { name: /Classic/ })).toBeChecked();
  f.setFailSave(false);

  // Switching tabs with changes asks; dismissing keeps the draft.
  const dismiss = answerConfirmation(page, "dismiss");
  await page.getByRole("tab", { name: "Preferences", exact: true }).click();
  await dismiss;
  await expect(d.getByRole("radio", { name: /Classic/ })).toBeChecked();

  // Discard restores saved values without writing.
  const discard = answerConfirmation(page, "accept");
  await d.getByRole("button", { name: "Discard changes" }).click();
  await discard;
  await expect(d.getByRole("radio", { name: /Modern/ })).toBeChecked();
  await expect(d.getByRole("button", { name: "Discard changes" })).toHaveCount(0);

  // No changes: leaving does not ask.
  await page.getByRole("tab", { name: "Preferences", exact: true }).click();
  await expect(page.locator("dialog.confirmation-dialog")).toHaveCount(0);
  await expect(page.locator("section.document-design")).toHaveCount(0);
  // The old Preferences card and its modal entry point are gone.
  await expect(page.getByText("Customize document design")).toHaveCount(0);
  // Browser history returns to the design workspace.
  await page.goBack();
  await expect(page.getByRole("tab", { name: "Design", exact: true })).toHaveAttribute("aria-selected", "true");
  expect(f.saves).toHaveLength(1);
});

test("design needs billing permission; files stay available to admins", async ({ page }) => {
  const f = await setup(page, { bill: false });
  await page.goto("./settings?section=documents&view=design");
  await expect(page.getByRole("tab", { name: "Design" })).toHaveCount(0);
  await expect(page.locator("section.document-design")).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Documents", exact: true })).toHaveAttribute("aria-selected", "true");
  expect(f.previews).toHaveLength(0);
  expect(f.saves).toHaveLength(0);
});

test("fiscal dialog is centred, keeps fiscal data and links to document design", async ({ page }) => {
  await setup(page);
  await page.goto("./settings?section=profile");
  await page.getByRole("button", { name: "Edit fiscal details" }).click();
  const dialog = page.getByRole("dialog", { name: "Business fiscal settings" });
  await expect(dialog).toBeVisible();
  const box = (await dialog.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThan(4);
  expect(Math.abs(box.y + box.height / 2 - vp.height / 2)).toBeLessThan(4);
  await dialog.getByRole("button", { name: "Payments & VAT", exact: true }).click();
  await expect(dialog.getByLabel("IBAN")).toHaveValue("ES123");
  await expect(dialog.getByLabel("Default VAT (%)")).toHaveValue("21");
  await expect(dialog.getByRole("combobox", { name: "Document layout" })).toHaveCount(0);
  // Only the body scrolls: the dialog itself never shows a second scrollbar.
  expect(await dialog.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  await dialog.getByRole("button", { name: "Open document design" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/section=documents/);
  await expect(design(page).getByRole("heading", { name: "Document design" })).toBeVisible();
});

test("Spanish dark document design fits phone, tablet and desktop", async ({ page }, info) => {
  await setup(page, { es: true, dark: true });
  await page.goto("./settings?section=documents");
  const d = design(page);
  await expect(d.getByRole("heading", { name: "Diseño de documentos" })).toBeVisible();
  await expect(d).toContainText("Estos ajustes se comparten con los miembros de la empresa.");
  await expect(d).toContainText("Los documentos históricos conservarán su diseño original.");
  for (const width of [320, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 860 });
    await expect(d.locator(".document-design-footer")).toBeVisible();
    expect(await noHorizontalScroll(page)).toBe(true);
    if (width === 390) await page.screenshot({ path: info.outputPath("document-design-es-390.png") });
  }
  // The preview survives every layout change and is not left loading.
  await expect(d.locator(".document-design-pdf")).toContainText("Sample modern #224466");
  await expect(d.locator(".document-design-pdf")).not.toContainText("Cargando PDF");
  await page.screenshot({ path: info.outputPath("document-design-es-dark.png") });
});
