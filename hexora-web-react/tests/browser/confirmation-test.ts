import { type Page, expect } from "@playwright/test";
/** Answers the real accessible application modal; never mocks its decision. */
export async function answerConfirmation(
  page: Page,
  action: "accept" | "dismiss",
  expectedText?: string,
) {
  const dialog = page.locator("dialog.confirmation-dialog");
  await expect(dialog).toBeVisible();
  if (expectedText) await expect(dialog).toContainText(expectedText);
  const original = await dialog.elementHandle();
  await dialog
    .locator("footer > button")
    .nth(action === "accept" ? 1 : 0)
    .click();
  await expect
    .poll(() => original!.evaluate((node) => !node.isConnected))
    .toBe(true);
  await original!.dispose();
}
const active = new WeakMap<Page, symbol>();
export function stopAutoConfirm(page: Page) {
  active.delete(page);
}
export async function autoConfirm(page: Page) {
  const token = Symbol();
  active.set(page, token);
  void (async () => {
    while (active.get(page) === token && !page.isClosed()) {
      const dialog = page.locator("dialog.confirmation-dialog");
      await dialog.waitFor({ state: "visible", timeout: 0 });
      if (active.get(page) !== token) return;
      const original = await dialog.elementHandle();
      await dialog.locator("footer > button").last().click();
      await expect
        .poll(() => original!.evaluate((node) => !node.isConnected))
        .toBe(true);
      await original!.dispose();
    }
  })().catch((error) => {
    if (!page.isClosed() && !String(error).includes("Test ended")) throw error;
  });
}
