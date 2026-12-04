import { expect, type Page } from "@playwright/test";

/**
 * Leaves the current destination for Home and comes back, using the desktop
 * workspace tab strip or, on phones, the mobile workspace history switcher.
 */
export async function leaveAndReturn(page: Page, destination: RegExp, home = "Home") {
  const tab = page.getByRole("tab", { name: home, exact: true });
  if (await tab.isVisible()) {
    await tab.click();
    await page.getByRole("tab", { name: destination }).click();
    return;
  }
  const open = async (name: string | RegExp) => {
    await page.locator(".tab-history summary").click();
    await page.locator(".workspace-switcher-row").getByRole("button", { name, exact: typeof name === "string" }).first().click();
  };
  await open(home);
  await expect(page.locator(".mobile-workspace-title")).toHaveText(home);
  await open(destination);
}

/** Text shown in the shared toast viewport. */
export const toastText = (page: Page, text: string | RegExp) =>
  page.locator(".toast-viewport .toast").filter({ hasText: text }).first();

/** Phones keep secondary bar actions collapsed; expand them before using one. */
export async function expandBarActions(page: Page) {
  await expect(page.locator(".global-bottom-bar")).toBeVisible();
  if ((page.viewportSize()?.width ?? 1280) > 700) return;
  const toggle = page.locator(".global-bottom-bar .bar-more-toggle");
  await expect(toggle).toBeVisible();
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
  await expect(page.locator(".global-bottom-bar .bar-secondary .bar-secondary-content")).toBeVisible();
}
