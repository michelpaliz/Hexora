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
  await page.goto("./");
  await page.getByLabel("Email", { exact: true }).fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("button", { name: "One", exact: true }).click();
  await expect(
    page.getByRole("tab", { name: "Inicio", exact: true }),
  ).toBeVisible();
}

test("tree preserves branches, tabs and compact flyouts", async ({ page }) => {
  await fixture(page);
  if (await page.locator('.app-shell').evaluate(el => el.classList.contains('compact'))) await page.locator('.collapse-action').click();
  const tree = page.locator(".navigation-tree");
  await tree.getByRole("button", { name: "Ingresos", exact: true }).click();
  await tree.getByRole("button", { name: "Facturas", exact: true }).click();
  await expect(tree.getByRole("button", {name: "Facturas recurrentes", exact:true})).toHaveText("Recurrentes");
  const create = tree.getByRole("button", {name: "Crear factura", exact:true});
  await create.focus();
  await create.press("ArrowUp");
  await expect(tree.getByRole("button", {name:"Envíos de facturas", exact:true})).toBeFocused();
  await tree
    .getByRole("button", { name: "Crear factura", exact: true })
    .click();
  await expect(
    page.getByRole("tab", { name: "Crear factura", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  if (
    await page
      .locator(".app-shell")
      .evaluate((el) => el.classList.contains("compact"))
  )
    await page.locator(".collapse-action").click();
  await tree.getByRole("button", { name: "Clientes", exact: true }).click();
  await expect(
    tree.getByRole("button", { name: "Ingresos", exact: true }),
  ).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".split-context")).toHaveCount(0);
  await page.locator(".collapse-action").click();
  await tree.getByRole("button", { name: "Ingresos", exact: true }).click();
  const flyout = page.getByRole("dialog", { name: "Ingresos", exact: true });
  await expect(flyout).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(flyout).toHaveCount(0);
  await expect(
    tree.getByRole("button", { name: "Ingresos", exact: true }),
  ).toBeFocused();
  await page.locator(".collapse-action").click();
  await expect(
    tree.getByRole("button", { name: "Ingresos", exact: true }),
  ).toHaveAttribute("aria-expanded", "true");
  await expect(
    tree.getByRole("button", { name: "Crear factura", exact: true }),
  ).toHaveAttribute("aria-current", "page");
});
test("limited access hides restricted branches", async ({ page }) => {
  await fixture(page, true);
  if (await page.locator('.app-shell').evaluate(el => el.classList.contains('compact'))) await page.locator('.collapse-action').click();
  const tree = page.locator(".navigation-tree");
  await expect(
    tree.getByRole("button", { name: "Ingresos", exact: true }),
  ).toHaveCount(0);
  await expect(
    tree.getByRole("button", { name: "Calendario", exact: true }),
  ).toBeVisible();
});

for (const theme of ["light", "dark", "lightBlue"]) {
  test(`active selection outranks expansion and follows tabs (${theme})`, async ({ page }, info) => {
    await fixture(page);
    await page.evaluate(theme => document.documentElement.dataset.theme = theme, theme);
    if (await page.locator('.app-shell').evaluate(el => el.classList.contains('compact'))) await page.locator('.collapse-action').click();
    const tree = page.locator('.navigation-tree');
    const income = tree.getByRole('button', { name: 'Ingresos', exact: true });
    const home = tree.getByRole('button', { name: 'Inicio', exact: true });
    await income.click();
    const paint = (locator: ReturnType<Page['locator']>) => locator.evaluate(el => {
      const s = getComputedStyle(el);
      return { background: s.backgroundColor, color: s.color, border: s.borderInlineStartColor, weight: s.fontWeight, width: s.borderInlineStartWidth };
    });
    const selected = await paint(home);
    expect(selected.weight).toBe('600');
    expect(selected.width).toBe('3px');
    expect(selected.border).toBe(selected.color);
    expect((await paint(income)).background).not.toBe(selected.background);
    expect((await paint(income)).border).toBe('rgba(0, 0, 0, 0)');
    await tree.getByRole('button', { name: 'Facturas', exact: true }).click();
    const leaf = tree.getByRole('button', { name: 'Facturas', exact: true }).filter({ hasText: /^Todas$/ });
    await leaf.click();
    if (await page.locator('.app-shell').evaluate(el => el.classList.contains('compact'))) await page.locator('.collapse-action').click();
    const current = tree.locator('[aria-current="page"]');
    await expect(current).toHaveCount(1);
    expect((await paint(current)).background).toBe(selected.background);
    expect((await paint(income)).border).toBe('rgba(0, 0, 0, 0)');
    await current.focus();
    await expect(current).toBeFocused();
    await page.screenshot({ path: info.outputPath(`sidebar-${theme}.png`) });
    await page.locator('.collapse-action').click();
    expect((await paint(income)).background).toBe(selected.background);
    expect((await paint(income)).border).toBe(selected.color);
    await income.focus();
    await expect(page.getByRole('tooltip')).toContainText('Ingresos');
    await page.getByRole('tab', { name: 'Inicio', exact: true }).click();
    await expect(home).toHaveAttribute('aria-current', 'page');
    await expect(income).toHaveAttribute('data-active-branch', 'false');
    await page.goBack();
    await expect(income).toHaveAttribute('data-active-branch', 'true');
    await page.reload();
    await expect(income).toHaveAttribute('data-active-branch', 'true');
    if (await page.locator('.app-shell').evaluate(el => el.classList.contains('compact'))) await page.locator('.collapse-action').click();
    await expect(income).toHaveAttribute('aria-expanded', 'true');
    await expect(tree.locator('[aria-current="page"]')).toHaveCount(1);
  });
}
