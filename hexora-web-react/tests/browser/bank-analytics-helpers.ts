import { expect, type Page } from "@playwright/test";

/** Narrow containers keep analytics filters in a bottom sheet; wide ones inline. */
export async function openAnalyticsFilters(page: Page) {
  const root = page.locator(".bank-analytics");
  const trigger = root.locator(".analytics-filter-bar > .compact-filter-trigger");
  await expect(root.locator(".analytics-filter-bar")).toBeVisible();
  if (await trigger.isVisible()) {
    await trigger.click();
    await expect(root.locator("dialog.analytics-sheet")).toBeVisible();
  }
}
export async function applyAnalyticsFilters(page: Page) {
  await page
    .locator(".bank-analytics")
    .getByRole("button", { name: "Apply", exact: true })
    .click();
  await expect(page.locator(".bank-analytics dialog.analytics-sheet")).toHaveCount(0);
}
export async function closeAnalyticsFilters(page: Page) {
  const sheet = page.locator(".bank-analytics dialog.analytics-sheet");
  if (await sheet.isVisible()) {
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
  }
}
