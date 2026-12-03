import { test, expect, type Page } from "@playwright/test";
async function fixture(page: Page, limited = false, automatic = false) {
  await page.addInitScript(automatic => { if (!automatic) localStorage.setItem("hexora.react.preferences.auto-collapse.u1", "false"); }, automatic);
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
    expect((await paint(income)).background).not.toBe(selected.background);
    expect((await paint(income)).border).toBe(selected.color);
    await income.focus();
    if (info.project.name === 'desktop') await expect(page.getByRole('tooltip')).toContainText('Ingresos');
    else await expect(income).toHaveAccessibleName('Ingresos');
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

test("category preferences survive compact mode and route activation reveals the current page", async ({ page }) => {
  await fixture(page);
  if (await page.locator('.app-shell').evaluate(el => el.classList.contains('compact'))) await page.locator('.collapse-action').click();
  const tree = page.locator('.navigation-tree');
  const operations = tree.getByRole('button', { name: 'Operaciones', exact: true });
  await tree.getByRole('button', { name: 'Ingresos', exact: true }).click();
  await tree.getByRole('button', { name: 'Facturas', exact: true }).click();
  await tree.getByRole('button', { name: 'Crear factura', exact: true }).click();
  if (await page.locator('.app-shell').evaluate(el => el.classList.contains('compact'))) await page.locator('.collapse-action').click();
  await operations.click();
  await expect(operations).toHaveAttribute('aria-expanded', 'false');
  await expect(operations).toContainText('Crear factura');
  await expect(tree.getByRole('button', { name: 'Ingresos', exact: true })).toHaveCount(0);
  await page.locator('.collapse-action').click();
  await expect(tree.getByRole('button', { name: 'Ingresos', exact: true })).toBeVisible();
  await page.locator('.collapse-action').click();
  await expect(operations).toHaveAttribute('aria-expanded', 'false');
  if (await page.evaluate(() => matchMedia("(max-width: 700px)").matches)) await page.locator(".collapse-action").click();
  await page.getByRole('tab', { name: 'Inicio', exact: true }).click();
  await page.getByRole('tab', { name: 'Crear factura', exact: true }).click();
  if (await page.locator(".app-shell").evaluate(el => el.classList.contains("compact"))) await page.locator(".collapse-action").click();
  await expect(operations).toHaveAttribute('aria-expanded', 'true');
  await expect(tree.getByRole('button', { name: 'Crear factura', exact: true })).toHaveAttribute('aria-current', 'page');
  const communication = tree.getByRole('button', { name: 'Comunicación', exact: true });
  await communication.click();
  await page.reload();
  if (await page.locator('.app-shell').evaluate(el => el.classList.contains('compact'))) await page.locator('.collapse-action').click();
  await expect(communication).toHaveAttribute('aria-expanded', 'false');
});

test("sidebar keeps utilities visible and preserves workspace width on narrow screens", async ({ page }, info) => {
  await fixture(page);
  await page.setViewportSize({ width: info.project.name === 'mobile' ? 390 : 1280, height: 600 });
  if (await page.locator('.app-shell').evaluate(el => el.classList.contains('compact'))) await page.locator('.collapse-action').click();
  const tree = page.locator('.navigation-tree');
  await tree.getByRole('button', { name: 'Ingresos', exact: true }).click();
  await tree.getByRole('button', { name: 'Facturas', exact: true }).click();
  for (const theme of ['light', 'dark', 'lightBlue']) {
    await page.evaluate(value => document.documentElement.setAttribute('data-theme', value), theme);
    await expect(page.locator('.tree-footer').getByRole('button', { name: 'Ajustes', exact: true })).toBeInViewport();
    await expect(page.locator('.tree-footer').getByRole('button', { name: 'Funciones Premium', exact: true })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  const row = tree.getByRole('button', { name: 'Inicio', exact: true });
  const height = await row.evaluate(el => el.getBoundingClientRect().height);
  if (info.project.name === 'mobile') expect(height).toBeGreaterThanOrEqual(44);
  else { expect(height).toBeGreaterThanOrEqual(32); expect(height).toBeLessThanOrEqual(36); }
  await page.screenshot({path: `/tmp/hexora-sidebar-density-${info.project.name}.png`});
});

test("nested accordion retains the current page and reveals its path when switching tabs", async ({ page }) => {
  await fixture(page, false, true);
  if (await page.locator('.app-shell').evaluate(el => el.classList.contains('compact'))) await page.locator('.collapse-action').click();
  await page.locator(".navigation-tree").getByRole("button", {name:"Operaciones", exact:true}).click();
  const tree = page.locator('.navigation-tree');
  await tree.getByRole('button', {name:'Ingresos', exact:true}).click();
  const invoices = tree.locator('.tree-row[aria-expanded]').filter({hasText:/^Facturas$/});
  const receipts = tree.locator('.tree-row[aria-expanded]').filter({hasText:/^Recibos$/});
  await invoices.click();
  const touch = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
  expect(await invoices.evaluate(el => el.getBoundingClientRect().height)).toBe(touch ? 44 : 32);
  expect(await tree.getByRole('button', {name:'Crear factura', exact:true}).evaluate(el => el.getBoundingClientRect().height)).toBe(touch ? 44 : 30);
  await tree.getByRole('button', {name:'Crear factura', exact:true}).click();
  if (await page.locator('.app-shell').evaluate(el => el.classList.contains('compact'))) await page.locator('.collapse-action').click();
  await receipts.click();
  await expect(invoices).toHaveAttribute('aria-expanded','false');
  await expect(invoices).toHaveAttribute('data-active-branch','true');
  await expect(receipts).toHaveAttribute('aria-expanded','true');
  await expect(page.getByRole('tab',{name:'Crear factura',exact:true})).toHaveAttribute('aria-selected','true');
  await expect(tree.getByRole('button',{name:'Crear factura',exact:true})).toHaveCount(0);
  await page.locator('.collapse-action').click();
  await tree.getByRole('button',{name:'Ingresos',exact:true}).click();
  const flyout = page.locator('.tree-flyout');
  await flyout.locator('.tree-row[aria-expanded]').filter({hasText:/^Facturas$/}).click();
  await expect(flyout.locator('.tree-row[aria-expanded]').filter({hasText:/^Recibos$/})).toHaveAttribute('aria-expanded','false');
  await flyout.locator('.tree-row[aria-expanded]').filter({hasText:/^Recibos$/}).click();
  await page.keyboard.press('Escape');
  await page.getByRole('tab',{name:'Inicio',exact:true}).click();
  await page.getByRole('tab',{name:'Crear factura',exact:true}).click();
  await page.locator('.collapse-action').click();
  await expect(invoices).toHaveAttribute('aria-expanded','true');
  await expect(receipts).toHaveAttribute('aria-expanded','false');
  await expect(tree.getByRole('button',{name:'Crear factura',exact:true})).toHaveAttribute('aria-current','page');
});

test("manual tree scroll survives compact mode and route activation reveals the leaf", async ({page}, info) => {
  test.skip(info.project.name !== 'desktop', 'Desktop scroll restoration; phone drawer covered by the accordion test.');
  await fixture(page);
  await page.setViewportSize({width:1280,height:600});
  const area = page.locator('.tree-scroll');
  await area.evaluate(el => {el.scrollTop = el.scrollHeight;});
  const before = await area.evaluate(el => el.scrollTop);
  expect(before).toBeGreaterThan(0);
  await page.locator('.collapse-action').click();
  await page.locator('.collapse-action').click();
  await expect.poll(() => area.evaluate(el => el.scrollTop)).toBeCloseTo(before, 0);
  await page.locator('.tree-footer').getByRole('button',{name:'Ajustes',exact:true}).click();
  await page.getByRole('tab',{name:'Inicio',exact:true}).click();
  await expect(page.locator('.navigation-tree').getByRole('button',{name:'Inicio',exact:true})).toBeInViewport();
  await expect.poll(() => area.evaluate(el => el.scrollTop)).toBeLessThan(before);
});

test("default category accordion keeps Calendar reachable without changing workspace tabs", async ({page}) => {
 await fixture(page,false,true);
 if(await page.locator('.app-shell').evaluate(el=>el.classList.contains('compact')))await page.locator('.collapse-action').click();
 const tree=page.locator('.navigation-tree');
 const category=(name:string)=>tree.getByRole('button',{name,exact:true});
 await expect(category('General')).toHaveAttribute('aria-expanded','true');
 await category('Operaciones').click();await expect(category('General')).toHaveAttribute('aria-expanded','false');
 await category('Ingresos').click();await category('Facturas').click();
 await category('Banco').click();await expect(category('Ingresos')).toHaveAttribute('aria-expanded','false');
 await category('Ingresos').click();await expect(tree.locator('.tree-row[aria-expanded]').filter({hasText:/^Facturas$/})).toHaveAttribute('aria-expanded','true');
 await category('Gestión').click();await expect(category('Operaciones')).toHaveAttribute('aria-expanded','false');
 await expect(page.getByRole('tab',{name:'Inicio',exact:true})).toHaveAttribute('aria-selected','true');
 await expect(category('Calendario')).toBeVisible();await category('Calendario').click();
 await expect(page.getByRole('tab',{name:'Calendario',exact:true})).toHaveAttribute('aria-selected','true');
 if(await page.locator('.app-shell').evaluate(el=>el.classList.contains('compact')))await page.locator('.collapse-action').click();
 await category('Comunicación').click();await expect(category('Gestión')).toHaveAttribute('aria-expanded','false');await expect(category('Gestión')).toContainText('Calendario');
 await expect(page.getByRole('tab',{name:'Calendario',exact:true})).toHaveAttribute('aria-selected','true');
 if(await page.evaluate(()=>matchMedia('(max-width:700px)').matches))await page.locator('.collapse-action').click();
 await page.getByRole('tab',{name:'Inicio',exact:true}).click();await page.getByRole('tab',{name:'Calendario',exact:true}).click();
 if(await page.locator('.app-shell').evaluate(el=>el.classList.contains('compact')))await page.locator('.collapse-action').click();
 await expect(category('Gestión')).toHaveAttribute('aria-expanded','true');await expect(category('Calendario')).toBeInViewport();
});

test("automatic collapse preference is configurable and survives reload", async ({page}) => {
 await fixture(page,false,true);await page.goto('./settings');
 await expect(page.getByRole('switch',{name:'Contraer automáticamente',exact:true})).toBeVisible();
 if(await page.locator('.mobile-menu-scrim').isVisible())await page.locator('.collapse-action').click();
 const toggle=page.getByRole('switch',{name:'Contraer automáticamente',exact:true});await expect(toggle).toBeChecked();await toggle.uncheck();
 if(await page.locator('.app-shell').evaluate(el=>el.classList.contains('compact')))await page.locator('.collapse-action').click();
 const tree=page.locator('.navigation-tree');const category=(name:string)=>tree.getByRole('button',{name,exact:true});
 for(const name of ['Operaciones','Gestión','Comunicación'])await category(name).click();
 for(const name of ['Operaciones','Gestión','Comunicación'])await expect(category(name)).toHaveAttribute('aria-expanded','true');
 await category('Ingresos').click();await category('Banco').click();await expect(category('Ingresos')).toHaveAttribute('aria-expanded','true');
 await category('Facturas').click();await category('Recibos').click();await expect(tree.locator('.tree-row[aria-expanded]').filter({hasText:/^Facturas$/})).toHaveAttribute('aria-expanded','true');
 await page.reload();await expect(toggle).not.toBeChecked();
 if(await page.locator('.mobile-menu-scrim').isVisible())await page.locator('.collapse-action').click();
 await toggle.check();
 if(await page.locator('.app-shell').evaluate(el=>el.classList.contains('compact')))await page.locator('.collapse-action').click();
 await expect(category('Configuración')).toHaveAttribute('aria-expanded','true');await expect(category('Operaciones')).toHaveAttribute('aria-expanded','false');
 await category('Operaciones').click();await expect(tree.locator('.tree-row[aria-expanded="true"][data-depth="0"]')).toHaveCount(1);
 await expect(tree.locator('[inert]')).toHaveCount(0);
 await page.screenshot({animations:'disabled',path:`/tmp/hexora-accordion-${test.info().project.name}.png`});
});

test('category height animates with simultaneous siblings and reverses safely', async ({page}) => {
  await fixture(page, false, true);
  if(await page.locator('.app-shell').evaluate(el=>el.classList.contains('compact'))) await page.locator('.collapse-action').click();
  const result = await page.locator('.navigation-tree').evaluate(async tree => {
    const buttons = Array.from(tree.querySelectorAll<HTMLButtonElement>('.tree-category'));
    const general = buttons.find(b => b.getAttribute('aria-label') === 'General')!;
    const operations = buttons.find(b => b.getAttribute('aria-label') === 'Operaciones')!;
    const panel = (button: HTMLElement) => button.nextElementSibling as HTMLElement;
    const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
    await wait(250);
    const before = panel(general).getBoundingClientRect().height;
    operations.click();
    await wait(90);
    const middle = panel(general).getBoundingClientRect().height;
    const incoming = panel(operations).getBoundingClientRect().height;
    const inert = panel(general).inert;
    general.click(); await wait(30); operations.click();
    await wait(300);
    return {before,middle,incoming,inert,closed:panel(general).getBoundingClientRect().height,
      remaining:panel(general).querySelectorAll('button').length,
      opened:panel(operations).getBoundingClientRect().height,
      expanded:operations.getAttribute('aria-expanded')};
  });
  expect(result.middle).toBeGreaterThan(0);
  expect(result.middle).toBeLessThan(result.before);
  expect(result.incoming).toBeGreaterThan(0);
  expect(result.inert).toBe(true);
  expect(result.closed).toBe(0);
  expect(result.remaining).toBe(0);
  expect(result.opened).toBeGreaterThan(0);
  expect(result.expanded).toBe('true');
  await expect(page.getByRole('tab',{name:'Inicio',exact:true})).toHaveAttribute('aria-selected','true');
});

test('reduced motion removes disclosure transitions and closed descendants', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await fixture(page,false,true);
  if(await page.locator('.app-shell').evaluate(el=>el.classList.contains('compact'))) await page.locator('.collapse-action').click();
  const tree = page.locator('.navigation-tree');
  await tree.getByRole('button',{name:'Operaciones',exact:true}).click();
  const closed = tree.locator('.tree-section').filter({has:page.getByRole('button',{name:'General',exact:true})}).locator(':scope > .tree-disclosure');
  await expect(closed.locator('button')).toHaveCount(0);
  expect(await closed.evaluate(el=>({height:el.getBoundingClientRect().height, duration:getComputedStyle(el).transitionDuration}))).toEqual({height:0,duration:'0s'});
});

test('workspace motion retains the shell and uses shorter fades for existing tabs', async ({page}) => {
  await fixture(page);
  await page.evaluate(() => {
    const original = Element.prototype.animate;
    Element.prototype.animate = function(frames, options) {
      if (this.id === 'workspace-main') {
        const main = this as HTMLElement;
        main.dataset.motionRuns = String(Number(main.dataset.motionRuns || 0) + 1);
        main.dataset.motionDuration = String(typeof options === 'object' ? options.duration : options);
      }
      return original.call(this, frames, options);
    };
    document.getElementById('workspace-main')!.dataset.retained = 'yes';
  });
  await page.locator('.navigation-tree').getByRole('button',{name:'Ajustes',exact:true}).click();
  const main = page.locator('#workspace-main');
  await expect(main).toHaveAttribute('data-motion-duration','150');
  await expect(main).toHaveAttribute('data-retained','yes');
  if(await page.locator('.mobile-menu-scrim').isVisible()) await page.locator('.collapse-action').click();
  await page.getByRole('tab',{name:'Inicio',exact:true}).click();
  await expect(main).toHaveAttribute('data-motion-duration','100');
  await expect(main).toHaveAttribute('data-motion-runs','2');
  await page.waitForTimeout(250);
  await expect(main).toHaveAttribute('data-motion-runs','2');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.getByRole('tab',{name:'Ajustes',exact:true}).click();
  await expect(main).toHaveAttribute('data-motion-runs','2');
  expect(await main.evaluate(el => getComputedStyle(el).getPropertyValue('--motion-screen').trim())).toBe('0ms');
});
