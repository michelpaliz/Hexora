import { test, expect, type Page } from "@playwright/test";
async function setup(
  page: Page,
  opts: { active?: boolean; member?: boolean; fail?: boolean } = {},
) {
  const writes: any[] = [];
  const groupId = "600000000000000000000001";
  await page.addInitScript((group) => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", group);
  }, groupId);
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api", "");
    let data: unknown = {};
    if (path === "/auth/profile") data = { _id: "u1", userName: "tester" };
    else if (path === "/users/me/preferences")
      data = { locale: "es", navigationDisplayMode: "iconsOnly" };
    else if (path === "/groups/user/tester")
      data = [
        {
          _id: groupId,
          name: "Mantenimiento Michel SI",
          features: {
            premiumEmail: !!opts.active,
            premiumBanking: !!opts.active,
            premiumAiChat: !!opts.active,
            premiumRoutes: !!opts.active,
          },
          subscription: {
            planName: "Business",
            status: "active",
            basePrice: { amount: 39, currency: "EUR" },
          },
        },
      ];
    else if (path.endsWith("/permissions"))
      data = {
        groupId,
        currentUserRole: opts.member ? "member" : "owner",
        permissions: { canViewAllData: true, canManageBilling: !opts.member },
      };
    else if (path === "/premium/requests") {
      writes.push(route.request().postDataJSON());
      return route.fulfill({
        status: opts.fail ? 503 : 202,
        json: opts.fail ? { message: "Unavailable" } : { ok: true },
      });
    }
    await route.fulfill({ json: data });
  });
  await page.goto("./premiumPlans");
  return writes;
}
test("feature cards, plan tabs and management routes", async ({
  page,
}, info) => {
  const writes = await setup(page, { active: true });
  const screen = page.locator(".premium-page");
  await expect(screen.locator(".premium-feature-grid > section")).toHaveCount(
    4,
  );
  await expect(screen.getByText("Activada", { exact: true })).toHaveCount(4);
  await page.screenshot({
    path: `/tmp/hexora-premium-${info.project.name}.png`,
  });
  await screen.getByRole("tab", { name: "Mi plan", exact: true }).click();
  await expect(
    screen.getByRole("heading", { name: "Business", exact: true }),
  ).toBeVisible();
  await screen
    .getByRole("tab", { name: "Funciones Premium", exact: true })
    .click();
  await screen
    .getByRole("region", { name: "Correo empresarial", exact: true })
    .getByRole("button", { name: "Gestionar", exact: true })
    .click();
  await expect(page).toHaveURL(/emails/);
  expect(writes).toHaveLength(0);
});
test("request is explicit, business scoped and remains pending across tabs", async ({
  page,
}) => {
  const writes = await setup(page);
  const card = page.getByRole("region", {
    name: "Correo empresarial",
    exact: true,
  });
  await card
    .getByRole("button", { name: "Solicitar acceso", exact: true })
    .click();
  expect(writes).toHaveLength(0);
  await page.getByLabel("Mensaje opcional").fill("Please review our options");
  await page
    .getByRole("button", { name: "Enviar solicitud", exact: true })
    .click();
  await expect(
    card.getByRole("button", { name: "Solicitud pendiente", exact: true }),
  ).toBeDisabled();
  expect(writes).toEqual([
    {
      groupId: "600000000000000000000001",
      feature: "email",
      message: "Please review our options",
    },
  ]);
  await page.getByRole("tab", { name: "Mi plan", exact: true }).click();
  await page.locator(".premium-page")
    .getByRole("tab", { name: "Funciones Premium", exact: true })
    .click();
  await expect(
    card.getByRole("button", { name: "Solicitud pendiente", exact: true }),
  ).toBeDisabled();
});
test("uncertain request blocks repeat sending and retains message", async ({
  page,
}) => {
  const writes = await setup(page, { fail: true });
  await page
    .getByRole("region", { name: "Correo empresarial", exact: true })
    .getByRole("button", { name: "Solicitar acceso", exact: true })
    .click();
  await page.getByLabel("Mensaje opcional").fill("Keep this");
  await page
    .getByRole("button", { name: "Enviar solicitud", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("No se pudo confirmar");
  await expect(page.getByLabel("Mensaje opcional")).toHaveValue("Keep this");
  await expect(
    page.getByRole("button", { name: "Enviar solicitud", exact: true }),
  ).toBeDisabled();
  expect(writes).toHaveLength(1);
});
test("member cannot manage enabled integrations", async ({ page }) => {
  await setup(page, { active: true, member: true });
  await expect(page.getByRole("button", {name: "Gestionar", exact:true})).toHaveCount(4);
  for (const button of await page
    .getByRole("button", { name: "Gestionar", exact: true })
    .all())
    await expect(button).toBeDisabled();
});
