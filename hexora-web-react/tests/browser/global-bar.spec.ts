import { test, expect, type Page } from "@playwright/test";

/** Shared top bar: compact primary row, animated secondary row, no overflow. */
async function setup(page: Page, options: { members?: boolean; businessType?: string } = {}) {
  await page.addInitScript(() => {
    sessionStorage.setItem("hexora.react.session", JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }));
    sessionStorage.setItem("hexora.react.business.u1", "b1");
  });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown;
    if (path === "/api/auth/profile") data = { _id: "u1", userName: "tester", name: "Helen", location: "Gandia, Spain" };
    else if (path === "/api/users/me/preferences") data = { locale: "es", themeMode: "light", globalHeaderPosition: "top" };
    else if (path === "/api/groups/user/tester")
      data = [
        { _id: "b1", name: "Construcciones y Reformas Mediterráneo del Levante", businessType: options.businessType ?? "Reformas" },
        { _id: "b2", name: "Otra empresa", businessType: "Limpieza" },
      ];
    else if (path.endsWith("/permissions"))
      data = { groupId: "b1", currentUserRole: options.members === false ? "worker" : "owner", permissions: { canViewAllData: true, canManageBilling: true } };
    else if (path.startsWith("/api/weather/")) data = { location: "Gandia, Spain", forecast: [{ date: "2026-12-04", minTemp: 12, maxTemp: 17, skyDescription: "Nublado" }] };
    else return route.fulfill({ status: 404, json: {} });
    await route.fulfill({ json: data });
  });
  await page.goto("./");
  const bar = page.getByRole("contentinfo", { name: "Barra de trabajo" }).or(page.locator(".global-bottom-bar")).first();
  await expect(bar).toBeVisible();
  return bar;
}
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

for (const width of [320, 360, 390, 430]) test(`phone top bar is compact and expands in one row at ${width}px`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: 760 });
  const bar = await setup(page);
  const box = async () => (await bar.boundingBox())!;
  // Collapsed: one ~56px row with menu, company, notifications and more.
  expect((await box()).height).toBeLessThanOrEqual(57);
  expect((await box()).y).toBeLessThanOrEqual(1);
  for (const name of ["Menú", "Notificaciones", "Más acciones"])
    await expect(bar.getByRole("button", { name, exact: true })).toBeVisible();
  const business = bar.locator(".bottom-business");
  await expect(business.locator(".bottom-business-label")).toHaveText("Reformas");
  await expect(business.locator(".bottom-business-name")).toHaveCSS("font-weight", "600");
  const photo = (await business.locator(".bottom-business-photo").boundingBox())!;
  expect(photo.width).toBe(32);
  // The company selector takes the remaining width of the row.
  const controls = 3 * 44;
  expect((await business.boundingBox())!.width).toBeGreaterThan(width - controls - 24);
  // The full company name is available in the selection menu.
  await expect(bar.getByRole("combobox", { name: "Empresa", exact: true }).locator("option").first()).toHaveText("Construcciones y Reformas Mediterráneo del Levante");
  // Collapsed secondary row takes no space and is inert.
  const secondary = bar.locator(".bar-secondary");
  expect((await secondary.boundingBox())?.height ?? 0).toBe(0);
  await expect(bar.getByRole("button", { name: "Preferencias rápidas", exact: true })).toBeHidden();
  await expect(bar.getByRole("button", { name: "Mover barra abajo" })).toBeHidden();
  for (const button of await bar.locator(".global-bottom-bar > .button, .bar-more-toggle, .bar-mobile-notifications").all()) {
    const b = (await button.boundingBox())!;
    expect(b.width).toBeGreaterThanOrEqual(44);
    expect(b.height).toBeGreaterThanOrEqual(44);
  }
  expect(await noOverflow(page)).toBe(true);
  await page.screenshot({ path: info.outputPath(`bar-collapsed-${width}.png`) });

  // Expanded: chevron state, one evenly distributed row with short labels.
  const toggle = bar.getByRole("button", { name: "Más acciones", exact: true });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(toggle.locator(".bar-less-icon")).toHaveCSS("opacity", "1");
  await expect.poll(async () => (await secondary.boundingBox())!.height).toBe(56);
  const items = secondary.locator(":is(.bottom-weather, .bottom-actions > .button):visible");
  const tops = new Set(await items.evaluateAll((nodes) => nodes.map((n) => Math.round(n.getBoundingClientRect().top))));
  expect(tops.size).toBe(1);
  const widths = await items.evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().width));
  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(2);
  for (const w of widths) expect(w).toBeGreaterThanOrEqual(44);
  await expect(secondary.locator(".bar-label[data-bar-label='preferences']")).toBeVisible();
  expect((await box()).height).toBeLessThanOrEqual(57 + 56);
  // Actions that do not fit move into a labelled overflow menu rather than wrapping.
  const overflow = bar.locator("#bottom-overflow");
  if (await overflow.isVisible()) {
    await overflow.click();
    await expect(page.getByRole("menu")).toBeVisible();
    await page.keyboard.press("Escape");
  }
  const avatar = (await secondary.locator(".bottom-avatar .identity-avatar").boundingBox());
  if (avatar) expect(avatar.width).toBeGreaterThanOrEqual(28), expect(avatar.width).toBeLessThanOrEqual(32);
  expect(await noOverflow(page)).toBe(true);
  await page.screenshot({ path: info.outputPath(`bar-expanded-${width}.png`) });

  // Expanded state survives navigation between modules.
  await bar.getByRole("button", { name: "Notificaciones", exact: true }).click();
  await expect(page.locator(".mobile-workspace-title")).toHaveText("Notificaciones");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  // Collapse returns to the single row.
  await toggle.click();
  await expect.poll(async () => (await secondary.boundingBox())?.height ?? 0).toBe(0);
  await expect.poll(async () => (await box()).height).toBeLessThanOrEqual(57);
});

test("unauthorised team action is not offered on phones", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  const bar = await setup(page, { members: false });
  await bar.getByRole("button", { name: "Más acciones", exact: true }).click();
  await expect(bar.getByRole("button", { name: "Miembros", exact: true })).toHaveCount(0);
  await expect(bar.locator(".bar-label[data-bar-label='members']")).toHaveCount(0);
});

for (const width of [768, 1440]) test(`tablet and desktop keep actions inline at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  const bar = await setup(page);
  await expect(bar.locator(".bar-more-toggle")).toBeHidden();
  for (const name of ["Descargas", "Preferencias rápidas", "Notificaciones"])
    await expect(bar.getByRole("button", { name, exact: true })).toBeVisible();
  // No duplicated back control: the brand logo returns to the business list.
  await expect(bar.getByRole("button", { name: "Volver a negocios", exact: true })).toBeHidden();
  await expect(bar.getByRole("button", { name: "Negocios", exact: true })).toBeVisible();
  await expect(bar.locator(".bar-label:visible")).toHaveCount(0);
  const centres = await bar.locator(".bottom-actions > .button:visible").evaluateAll((nodes) => nodes.map((n) => { const r = n.getBoundingClientRect(); return r.top + r.height / 2; }));
  expect(Math.max(...centres) - Math.min(...centres)).toBeLessThan(2);
  const avatar = (await bar.locator(".bottom-avatar .identity-avatar").boundingBox())!;
  expect(avatar.width).toBeLessThanOrEqual(32);
  expect(avatar.width).toBeGreaterThanOrEqual(28);
  expect(await bar.locator(".bottom-avatar").evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("0px");
  expect(await noOverflow(page)).toBe(true);
});
