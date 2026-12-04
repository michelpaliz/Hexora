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
    page.locator(".mobile-workspace-title"),
  ).toBeVisible();
}


for(const width of [320,360,375,390,414,430]) test(`mobile shell and document steps at ${width}px`, async({page})=>{
 await page.setViewportSize({width,height:800}); await fixture(page);
 const drawer=page.locator('.mobile-navigation-drawer');
 await expect(drawer).not.toBeVisible();
 const workspace=await page.locator('.workspace').boundingBox(); expect(workspace!.width).toBe(width);
 const bar=await page.locator('.global-bottom-bar').boundingBox(); expect(bar!.height).toBeLessThanOrEqual(56);
 await page.getByRole('button',{name:'Menú',exact:true}).click(); await expect(drawer).toBeVisible();
 await drawer.getByRole('button',{name:'Ingresos',exact:true}).click();
 await drawer.getByRole('button',{name:'Facturas',exact:true}).click(); await expect(drawer).toBeVisible();
 await drawer.getByRole('button',{name:'Crear factura',exact:true}).click(); await expect(drawer).not.toBeVisible();
 await expect(page.locator('.mobile-step-summary')).toContainText('1/4');
 await expect(page.locator('.responsive-step-details')).not.toBeVisible();
 await page.locator('.mobile-step-summary').click(); await expect(page.locator('.responsive-step-details')).toBeVisible();
 await page.locator('.mobile-step-summary').click();
 await page.locator('.tab-history summary').click();
 await page.locator('.workspace-switcher-row').getByRole('button',{name:'Inicio',exact:true}).click();
 await expect(page.locator('.mobile-workspace-title')).toHaveText('Inicio');
 await page.locator('.tab-history summary').click();
 await page.locator('.workspace-switcher-row').getByRole('button',{name:'Crear factura',exact:true}).click();
 await expect(page.locator('.mobile-step-summary')).toContainText('1/4');
 await page.getByRole('button',{name:'Menú',exact:true}).click(); await page.keyboard.press('Escape'); await expect(drawer).not.toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.getByRole('button',{name:'Más acciones'}).click(); await expect(page.locator('.bottom-actions')).toBeVisible();
 await page.keyboard.press('Escape');
 await page.locator('.tab-history summary').click();
 await rowsClose();
 async function rowsClose() {
   await page.locator('.workspace-switcher-row').getByRole('button',{name:'Cerrar Crear factura',exact:true}).click();
   await page.locator('.history-popover').getByRole('button',{name:'Crear factura',exact:true}).click();
   await expect(page.locator('.mobile-step-summary')).toContainText('1/4');
 }
 for(const theme of ['light','dark','lightBlue']) {await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme); expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
 await page.screenshot({path:test.info().outputPath('mobile-shell.png')});
});
