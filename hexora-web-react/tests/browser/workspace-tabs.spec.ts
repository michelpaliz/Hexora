import { test, expect, type Page } from "@playwright/test";
async function fixture(page: Page, limited = false) {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    let data: unknown;
    if (url.pathname === "/api/auth/login")
      data = { accessToken: "test-access", refreshToken: "test-refresh" };
    else if (url.pathname === "/api/auth/profile")
      data = { _id: "u1", userName: "tester" };
    else if (url.pathname === "/api/users/me/preferences")
      data = {
        locale: "es",
        themeMode: "light",
        navigationDisplayMode: "iconsAndText",
      };
    else if (url.pathname === "/api/groups/user/tester")
      data = [
        {
          _id: "g1",
          name: "One",
          features: { premiumAiChat: true, premiumEmail: true },
        },
      ];
    else if (url.pathname.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: limited ? "member" : "owner",
        permissions: { canViewAllData: !limited, canManageBilling: !limited },
      };
    else if (url.pathname === "/api/agenda/work")
      data = { items: [], total: 0, hasMore: false };
    else if (url.pathname.includes("/invoices/group/")) data = [];
    else return route.fulfill({ status: 404, json: {} });
    await route.fulfill({ json: data });
  });
  // Tab behavior uses a fixture session independently of the login screen.
  await page.addInitScript(() => sessionStorage.setItem("hexora.react.session", JSON.stringify({ accessToken: "test-access", refreshToken: "test-refresh" })));
  await page.goto("./");
  await page.getByRole("button", { name: "One", exact: true }).click();
  await expect(
    page.getByRole("tab", { name: "Inicio", exact: true }),
  ).toBeVisible();
}
test("workspace tabs match Flutter controls and remain keyboard accessible", async ({ page }, info) => {
  if (info.project.name === "desktop") await page.setViewportSize({width: 1100, height: 900});
  await fixture(page);
  for (const name of ["Clientes", "Calendario", "Trabajadores", "Telegram", "Notificaciones", "Ajustes"]) {
    if (await page.locator('.app-shell').evaluate(el => el.classList.contains('compact'))) await page.locator('.collapse-action').click();
    const node = page.locator('.navigation-tree').getByRole('button', { name, exact: true });
    await node.click();
    if (name === 'Clientes') await page.locator('.tree-children').getByRole('button', {name:'Clientes', exact:true}).click();
  }
  const folder = page.getByLabel("Pestañas abiertas", { exact: true });
  await folder.click();
  await expect(page.locator(".history-popover").getByRole("button", { name: "Inicio", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".history-popover")).toBeHidden();
  await expect(folder).toBeFocused();
  await expect(page.getByRole("button", { name: "Desplazar pestañas a la izquierda", exact: true })).toBeEnabled();
  const beforeScroll = await page.locator(".workspace-tabs").evaluate(el => el.scrollLeft);
  await page.getByRole("button", { name: "Desplazar pestañas a la izquierda", exact: true }).click();
  await expect.poll(() => page.locator(".workspace-tabs").evaluate(el => el.scrollLeft)).toBeLessThan(beforeScroll);
  await folder.click();
  await page.locator(".history-popover").getByRole("button", { name: "Inicio", exact: true }).click();
  await expect(page.getByRole("tab", { name: "Inicio", exact: true })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "Inicio", exact: true }).press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Clientes", exact: true })).toHaveAttribute("aria-selected", "true");
  // Resizing must reveal the whole active tab, including its close control.
  await page.setViewportSize({ width: 360, height: 800 });
  await expect.poll(async () => page.locator(".workspace-tabs").evaluate(list => {
    const active = list.querySelector('[aria-selected="true"]')!.closest('.workspace-tab')!;
    const a = active.getBoundingClientRect(), b = list.getBoundingClientRect();
    return a.left >= b.left - 1 && a.right <= b.right + 1;
  })).toBe(true);
  if (info.project.name === "desktop") await page.setViewportSize({width: 1100, height: 900});
  // An expanded tablet sidebar becomes a modal menu after narrowing. Dismiss
  // that preserved menu before interacting with the workspace behind its scrim.
  const scrim = page.locator(".mobile-menu-scrim");
  if (await scrim.isVisible()) await page.locator(".sidebar-header").click();
  await page.getByRole("button", { name: "Cerrar Clientes", exact: true }).click();
  await expect(page.getByRole("tab", { name: "Clientes", exact: true })).toHaveCount(0);
  await folder.click();
  await page.locator(".history-popover").getByRole("button", { name: "Clientes", exact: true }).click();
  await expect(page.getByRole("tab", { name: "Clientes", exact: true })).toHaveAttribute("aria-selected", "true");
  const closeBox = await page.getByRole("button", { name: "Cerrar Clientes", exact: true }).boundingBox();
  const listBox = await page.locator(".workspace-tabs").boundingBox();
  expect(closeBox!.x + closeBox!.width).toBeLessThanOrEqual(listBox!.x + listBox!.width + 1);
  await expect(page.locator(".workspace-tabs")).toHaveCSS("scrollbar-width", "none");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("tabs-light.png") });
  await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
  await page.screenshot({ path: info.outputPath("tabs-dark.png") });
  await page.evaluate(() => { document.documentElement.dataset.theme = "lightBlue"; });
  await expect(page.locator(".tab-strip")).toHaveCSS("background-color", await page.locator(".global-bottom-bar").evaluate(el => getComputedStyle(el).backgroundColor));
  await page.screenshot({ path: info.outputPath("tabs-navy.png") });
});
