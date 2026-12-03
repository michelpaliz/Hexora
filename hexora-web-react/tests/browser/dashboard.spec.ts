import { test, expect } from "@playwright/test";
test("business dashboard shows real scoped counts, billing and plan; resets on business switch", async ({
  page,
}) => {
  const mutations: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    let data: unknown;
    if (
      route.request().method() !== "GET" &&
      url.pathname !== "/api/auth/login"
    )
      mutations.push(url.pathname);
    if (url.pathname === "/api/auth/login")
      data = { accessToken: "fixture", refreshToken: "fixture" };
    else if (url.pathname === "/api/auth/profile")
      data = { _id: "u1", userName: "tester", name: "Helen" };
    else if (url.pathname === "/api/users/me/preferences")
      data = {
        locale: "en",
        themeMode: "light",
        navigationDisplayMode: "iconsAndText",
      };
    else if (url.pathname === "/api/groups/user/tester")
      data = [
        {
          _id: "b1",
          name: "Social Hexora",
          description: "Software development",
          subscription: { planName: "Hexora", status: "active" },
        },
        { _id: "b2", name: "Second business" },
      ];
    else if (url.pathname.endsWith("/permissions"))
      data = {
        groupId: url.pathname.split("/")[3],
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: true },
      };
    else if (url.pathname === "/api/invoices/group/b1")
      data = [
        { groupId: "b1", paidAmount: 2 },
        { groupId: "b1", paymentStatus: "pending" },
      ];
    else if (url.pathname === "/api/invoices/group/b2")
      return route.fulfill({ status: 500, json: { message: "Unavailable" } });
    else if (url.pathname === "/api/clients")
      data =
        url.searchParams.get("groupId") === "b1"
          ? [{ _id: "c1", groupId: "b1", name: "Client", isActive: true }]
          : [];
    else if (url.pathname === "/api/billing-profiles/group/b1")
      data = {
        groupId: "b1",
        legalName: "Social Hexora SL",
        taxId: "B12345678",
        email: "hello@example.com",
      };
    else
      return route.fulfill({
        status: 404,
        json: { message: "Not in fixture" },
      });
    await route.fulfill({ json: data });
  });
  await page.goto("./");
  await page.getByLabel("Email", { exact: true }).fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("button", { name: /^Social Hexora/ }).click();
  if (test.info().project.name === "mobile")
    await page
      .locator(".sidebar")
      .getByRole("button", { name: "Collapse menu", exact: true })
      .click();
  const home = page.locator(".business-home");
  await expect(home.getByRole("heading", { name: /Helen/ })).toBeVisible();
  await expect(home.locator(".dashboard-stat strong")).toHaveText([
    "2",
    "1",
    "1",
    "1",
  ]);
  const tabHeight = await home.locator('.home-tabs').evaluate(el => el.getBoundingClientRect().height);
  expect(tabHeight).toBeLessThanOrEqual(test.info().project.name === 'mobile' ? 50 : 40);
  const meter = home.getByRole('meter');
  await expect(meter).toHaveAttribute('value', '1');
  await expect(meter).toHaveAttribute('max', '2');
  await expect(home.getByText('Includes partial payments', {exact:true})).toBeVisible();
  expect(await home.locator('#home-tools .dashboard-shortcut').count()).toBeLessThanOrEqual(6);
  if(test.info().project.name === 'desktop') {
    const tops = await home.locator('.dashboard-stat').evaluateAll(nodes => nodes.map(n => Math.round(n.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
  }
  await page.locator("#home-tab-business").click();
  await expect(
    home.getByText("Social Hexora SL", { exact: true }),
  ).toBeVisible();
  await expect(
    home.getByText("Needs attention", { exact: true }),
  ).toBeVisible();
  await page.locator("#home-tab-summary").click();
  await expect(
    home.getByRole("button", { name: "New invoice", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `/tmp/hexora-dashboard-${test.info().project.name}.png`,
  });
  await page.locator("#home-tab-business").click();
  await home.getByRole("button", { name: /Explore Premium/ }).click();
  await expect(
    page.getByRole("tabpanel", { name: "Premium features", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Business", exact: true })
    .selectOption("b2");
  if (test.info().project.name === "mobile") {
    await expect(page.locator(".collapse-action")).toHaveAttribute("aria-expanded", "true");
    await page.locator(".collapse-action").click();
  }
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await expect(page.locator("#home-tab-summary")).toHaveAttribute("aria-selected", "true");
  await expect(home.locator(".dashboard-stat strong")).toHaveText([
    "—",
    "—",
    "—",
    "0",
  ]);
  await expect(home.getByText("Social Hexora SL", { exact: true })).toHaveCount(
    0,
  );
  expect(mutations).toEqual([]);
  expect(errors).toEqual([]);
});
