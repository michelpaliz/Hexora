import { expect, type Page } from "@playwright/test";
/** Works for both inline desktop filters and the shared container-width dialog. */
export async function openToolbarFilters(page: Page) {
  await expect(page.locator(".compact-page-toolbar").first()).toBeVisible();
  if (await page.locator(".compact-filter-dialog").isVisible()) return;
  await page.waitForTimeout(300); // allow sidebar/detail transitions and ResizeObserver to settle
  const trigger = page.locator(".compact-filter-trigger");
  if ((await trigger.count()) && (await trigger.isVisible()))
    await trigger.click();
}
export async function closeToolbarFilters(page: Page) {
  const dialog = page.locator(".compact-filter-dialog");
  if (await dialog.count())
    await dialog
      .getByRole("button", { name: /^(Close|Cerrar)$/ })
      .last()
      .click();
  await expect(dialog).not.toBeVisible();
}
export async function openDateRange(page: Page) {
  await openToolbarFilters(page);
  await page
    .locator(".range-trigger")
    .filter({ visible: true })
    .first()
    .click();
}
export async function applyDateRange(page: Page) {
  await page
    .locator(".date-range-dialog")
    .getByRole("button", { name: /^(Apply|Aplicar)$/ })
    .click();
  await closeToolbarFilters(page);
}
