import { test, expect, type Page } from "@playwright/test";

const events = [
  { id: "e1", groupId: "g1", title: "Limpieza de cristales", startDate: "2026-12-02T09:00:00Z", endDate: "2026-12-02T10:00:00Z", type: "work_visit", isDone: false, ownerId: "u1", recipients: [] },
  { id: "e2", groupId: "g1", title: "Revisión jardín", startDate: "2026-12-05T15:00:00Z", endDate: "2026-12-05T16:30:00Z", type: "work_visit", isDone: false, ownerId: "u1", recipients: [] },
];

async function setup(page: Page, locale = "es") {
  await page.clock.install({ time: new Date("2026-12-02T10:30:00Z") });
  await page.addInitScript(() => {
    sessionStorage.setItem("hexora.react.session", JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }));
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url()), path = url.pathname;
    let data: unknown;
    if (path === "/api/auth/profile") data = { _id: "u1", userName: "tester" };
    else if (path === "/api/users/me/preferences") data = { locale, themeMode: "light", navigationDisplayMode: "iconsOnly" };
    else if (path === "/api/groups/user/tester") data = [{ _id: "g1", name: "Jardines" }];
    else if (path.endsWith("/permissions")) data = { groupId: "g1", currentUserRole: "owner", permissions: { canViewAllData: true, canManageBilling: true } };
    else if (path === "/api/groups/g1") data = { _id: "g1", name: "Jardines", userIds: ["u1"] };
    else if (path === "/api/users/u1") data = { _id: "u1", userName: "tester", name: "Ana" };
    else if (path === "/api/agenda/work") data = { items: events, total: events.length, hasMore: false };
    else return route.fulfill({ status: 404, json: {} });
    await route.fulfill({ json: data });
  });
  await page.goto("./calendar");
  await expect(page.locator(".calendar-toolbar")).toBeVisible();
  if (await page.locator(".mobile-menu-scrim").isVisible())
    await page.locator(".sidebar .collapse-action").click();
}
const views = ["Día", "Semana", "Mes", "Agenda"];

for (const width of [320, 360, 390, 430, 768, 1440]) test(`calendar chrome stays compact at ${width}px`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: width < 700 ? 740 : 900 });
  await setup(page);
  const selector = page.getByRole("navigation", { name: "Calendario" });
  // The view selector is never empty: every option shows its label.
  for (const name of views) {
    const button = selector.getByRole("button", { name, exact: true });
    await expect(button).toBeVisible();
    await expect(button.locator(".calendar-view-label")).toBeVisible();
    expect((await button.boundingBox())!.width).toBeGreaterThan(20);
  }
  // No duplicated visible heading; one compact date row.
  await expect(page.locator(".calendar-workspace > .page-heading")).toHaveCount(0);
  const nav = page.locator(".calendar-date-nav");
  expect((await nav.boundingBox())!.height).toBeLessThanOrEqual(50);
  await selector.getByRole("button", { name: "Mes", exact: true }).click();
  await expect(nav.locator(".calendar-date-picker strong")).toHaveText("diciembre de 2026");
  await selector.getByRole("button", { name: "Semana", exact: true }).click();
  // All seven weekdays fit; the grid fills the workspace and owns vertical scrolling.
  const headings = page.locator(".calendar-column-heading");
  await expect(headings).toHaveCount(7);
  for (const heading of await headings.all())
    expect((await heading.boundingBox())!.x + (await heading.boundingBox())!.width).toBeLessThanOrEqual(width + 1);
  const content = page.locator(".workspace-content");
  expect(await content.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const grid = page.locator(".calendar-time-scroll");
  const gridBox = (await grid.boundingBox())!, contentBox = (await content.boundingBox())!;
  expect(contentBox.y + contentBox.height - (gridBox.y + gridBox.height)).toBeLessThan(40);
  // Weekday headers stay visible while the hours scroll.
  await grid.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  expect(Math.abs((await headings.first().boundingBox())!.y - gridBox.y)).toBeLessThan(3);
  // Today (filled) and the selected date (ring) are distinguishable.
  await expect(page.locator('.calendar-day-heading[data-today]')).toHaveCount(1);
  await page.locator(".calendar-day-label").nth(4).click();
  await selector.getByRole("button", { name: "Semana", exact: true }).click();
  await expect(page.locator('.calendar-day-heading[data-selected]:not([data-today])')).toHaveCount(1);
  expect((await grid.boundingBox())!.width).toBeGreaterThan((await content.boundingBox())!.width - 60);
  await grid.evaluate((el) => { el.scrollTop = 600; });
  await page.waitForTimeout(300); // let the view transition settle
  await page.screenshot({ path: info.outputPath(`calendar-week-${width}.png`) });
});

test("secondary actions live in one menu and the view preference persists", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await setup(page, "en");
  // New users on phones start in Day view.
  await expect(page.getByRole("button", { name: "Day", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Refresh", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "More actions: Calendar", exact: true }).click();
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem")).toHaveText(["New task", "Refresh", "Advanced calendar tools in Flutter"]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "New event", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Month", exact: true }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Month", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("calendar transitions respect reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setup(page, "en");
  expect(await page.locator(".calendar-grid-scroll").evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
});
