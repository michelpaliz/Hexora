import { test, expect, type Page } from "@playwright/test";
import { fixturePdf } from "../fixtures/pdf";
async function setup(page: Page, mode = "normal", waitForSend?: Promise<void>) {
  const writes: unknown[] = [];
  let delivered = false;
  const customer = {
    id: "c1",
    groupId: "g1",
    name: "Maria",
    billing: { email: "billing@example.com" },
  };
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/invoices/i1/pdf/preview")
      return route.fulfill({
        contentType: "application/pdf",
        body: fixturePdf(),
      });
    if (url.pathname === "/api/invoices/i2/pdf/preview")
      return route.fulfill({ contentType: "text/html", body: "not a PDF" });
    if (url.pathname === "/api/auth/profile")
      return route.fulfill({ json: { id: "u1", userName: "tester" } });
    if (url.pathname === "/api/users/me/preferences")
      return route.fulfill({ json: { locale: "en", themeMode: "light" } });
    if (url.pathname === "/api/groups/user/tester")
      return route.fulfill({
        json: [
          { id: "g1", name: "Business", features: { premiumEmail: true } },
        ],
      });
    if (url.pathname.endsWith("/permissions"))
      return route.fulfill({
        json: {
          groupId: "g1",
          currentUserRole: mode === "denied" ? "member" : "owner",
          permissions: {
            canViewAllData: true,
            canManageBilling: mode !== "denied",
          },
        },
      });
    if (url.pathname === "/api/invoices/group/g1")
      return route.fulfill({
        json: [
          {
            id: "i1",
            groupId: "g1",
            clientId: "c1",
            clientName: "Maria",
            status: "issued",
            invoiceNumber: "001",
            issueDate: "2026-12-01",
            total: 100,
            currency: "EUR",
            deliveryStatus: delivered ? "sent" : "not_sent",
          },
          {
            id: "i2",
            groupId: "g1",
            clientId: "c1",
            clientName: "Maria",
            status: "issued",
            invoiceNumber: "002",
            issueDate: "2026-12-01",
            total: 50,
            currency: "EUR",
            deliveryStatus: delivered ? "sent" : "not_sent",
          },
          {
            id: "i3",
            groupId: "g1",
            clientId: "c2",
            clientName: "No email",
            status: "issued",
            invoiceNumber: "003",
            total: 70,
            currency: "EUR",
          },
        ],
      });
    if (url.pathname === "/api/clients")
      return route.fulfill({
        json: [customer, { id: "c2", groupId: "g1", name: "No email" }],
      });
    if (url.pathname === "/api/clients/c1")
      return route.fulfill({ json: customer });
    if (url.pathname === "/api/mail/account")
      return route.fulfill({
        json: { configured: true, emailAddress: "office@example.com" },
      });
    if (url.pathname === "/api/mail/footers/default")
      return route.fulfill({
        json: {
          footer:
            mode === "images"
              ? {
                  html: '<img alt="Business logo" src="https://assets.example.test/logo.png"><script>parent.previewScriptRan = true</script>',
                }
              : null,
        },
      });
    if (url.pathname === "/api/mail/footers/preview")
      return route.fulfill({
        json: {
          html: '<img alt="Business logo" src="https://assets.example.test/logo.png"><script>parent.previewScriptRan = true</script>',
        },
      });
    if (url.pathname === "/api/mail/templates/recommendations/invoices")
      return route.fulfill({
        json: {
          items: [
            {
              key: "i1,i2",
              template: {
                id: "tpl",
                subject: "Invoices {{invoiceNumbers}}",
                text: "Hello {{clientName}}",
              },
            },
          ],
        },
      });
    if (url.pathname === "/api/mail/send") {
      writes.push(route.request().postDataJSON());
      await waitForSend;
      if (mode === "failed")
        return route.fulfill({
          status: 400,
          json: { message: "Invalid recipient" },
        });
      if (mode === "unknown")
        return route.fulfill({
          status: 202,
          json: { ok: true, inProgress: true },
        });
      delivered = true;
      return route.fulfill({ json: { ok: true, messageId: "msg" } });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  await page.goto("./invoiceSends");
  return writes;
}
test("groups, reviews and sends only eligible invoices", async ({
  page,
}, testInfo) => {
  const writes = await setup(page);
  await expect(
    page.getByRole("heading", { name: "Invoice sending" }),
  ).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: "No email", exact: true }),
  ).toBeDisabled();
  await page.screenshot({
    path: `/tmp/hexora-sending-${testInfo.project.name}.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "View invoices: Maria" }).click();
  await expect(page.getByText("001", { exact: true })).toBeVisible();
  await page.getByRole("checkbox", { name: "Maria", exact: true }).check();
  await page
    .getByRole("button", { name: "Review sending", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("billing@example.com");
  await expect(dialog).toContainText("Invoices 001, 002");
  expect(writes).toHaveLength(0);
  await dialog
    .getByRole("button", { name: "Preview PDF 001", exact: true })
    .click();
  const viewer = dialog.locator(".hexora-pdf");
  await expect(viewer.locator("canvas").first()).toBeVisible();
  if (await viewer.locator(".hexora-pdf-overflow").isVisible())
    await viewer.locator(".hexora-pdf-overflow summary").click();
  const download = page.waitForEvent("download");
  await viewer.getByRole("link", { name: "Download PDF", exact: true }).click();
  const stream = await (await download).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString()).toBe(fixturePdf());
  expect(writes).toHaveLength(0);
  await dialog
    .getByRole("button", { name: "Close PDF 001", exact: true })
    .click();
  await expect(viewer).toHaveCount(0);
  await dialog
    .getByRole("button", { name: "Preview PDF 002", exact: true })
    .click();
  await expect(dialog.getByRole("alert")).toContainText(
    "The PDF could not be loaded.",
  );
  await expect(
    dialog.getByRole("button", { name: "Retry", exact: true }),
  ).toBeVisible();
  expect(writes).toHaveLength(0);
  await page.getByRole("button", { name: "Confirm and send (1)" }).click();
  await expect(page.getByRole("status")).toContainText("1 sent");
  expect(writes).toHaveLength(1);
  expect(writes[0]).toMatchObject({
    to: ["billing@example.com"],
    invoiceIds: ["i1", "i2"],
    attachInvoicePdf: true,
  });
  await expect(
    page.getByText("Sending completed", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "View history", exact: true }).click();
  await expect(page.locator(".sending-footer")).toHaveCount(0);
  await expect(page.getByText("Maria", { exact: true })).toBeVisible();
  if (testInfo.project.name === "mobile")
    await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("pending send result is not success and cannot be resubmitted", async ({
  page,
}) => {
  const writes = await setup(page, "unknown");
  await page.getByRole("checkbox", { name: "Maria", exact: true }).check();
  await page
    .getByRole("button", { name: "Review sending", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm and send (1)" }).click();
  await expect(page.getByRole("status")).toContainText("0 sent");
  await expect(page.getByRole("status")).toContainText("1 to verify");
  await expect(
    page.getByRole("checkbox", { name: "Maria", exact: true }),
  ).toBeDisabled();
  expect(writes).toHaveLength(1);
});
test("denied user cannot enter sending workflow", async ({ page }) => {
  const writes = await setup(page, "denied");
  await expect(
    page.getByText(
      "You do not have permission to manage sending for this business.",
    ),
  ).toBeVisible();
  expect(writes).toHaveLength(0);
});

test("review renders HTTPS footer images inside a sandbox without sending", async ({
  page,
}) => {
  const imageHeaders: Record<string, string>[] = [];
  await page.route("https://assets.example.test/logo.png", async (route) => {
    imageHeaders.push(route.request().headers());
    await route.fulfill({
      contentType: "image/png",
      body: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0y8AAAAASUVORK5CYII=",
        "base64",
      ),
    });
  });
  const writes = await setup(page, "images");
  await page.getByRole("checkbox", { name: "Maria", exact: true }).check();
  await page
    .getByRole("button", { name: "Review sending", exact: true })
    .click();
  const frame = page.frameLocator('iframe[title="Email footer"]');
  await expect(frame.getByAltText("Business logo")).toBeVisible();
  await expect
    .poll(() =>
      frame
        .getByAltText("Business logo")
        .evaluate((el) => (el as HTMLImageElement).naturalWidth),
    )
    .toBe(1);
  expect(imageHeaders).toHaveLength(1);
  expect(imageHeaders[0]).not.toHaveProperty("authorization");
  expect(imageHeaders[0]).not.toHaveProperty("referer");
  expect(
    await page.evaluate(() => (window as any).previewScriptRan),
  ).toBeUndefined();
  await expect(page.locator('iframe[title="Email footer"]')).toHaveAttribute(
    "sandbox",
    "",
  );
  expect(writes).toHaveLength(0);
});

test("shows real progress and preserves completion until history is opened", async ({
  page,
}, testInfo) => {
  let finish!: () => void;
  const gate = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const writes = await setup(page, "normal", gate);
  await page.getByRole("checkbox", { name: "Maria", exact: true }).check();
  await page
    .getByRole("button", { name: "Review sending", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm and send (1)" }).click();
  const footer = page.locator(".sending-footer");
  await expect(footer).toContainText("Sending invoices…");
  await expect(footer.getByRole("progressbar")).toHaveAttribute("value", "0");
  await expect(footer).toContainText("1 pending");
  finish();
  await expect(footer).toContainText("Sending completed");
  await expect(footer).toContainText("2 invoices");
  await expect(footer).not.toContainText("Select customers to continue");
  await expect(footer.getByRole("progressbar")).toHaveCount(0);
  if (testInfo.project.name === "mobile")
    await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `/tmp/hexora-send-complete-${testInfo.project.name}.png`,
    fullPage: true,
  });
  await page.getByRole("tab", { name: "History", exact: true }).click();
  await page.getByRole("tab", { name: "Pending", exact: true }).click();
  await expect(footer).toContainText("Sending completed");
  expect(writes).toHaveLength(1);
});
test("failed sending offers attention without retrying the write", async ({
  page,
}) => {
  const writes = await setup(page, "failed");
  await page.getByRole("checkbox", { name: "Maria", exact: true }).check();
  await page
    .getByRole("button", { name: "Review sending", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm and send (1)" }).click();
  await expect(page.locator(".sending-footer")).toContainText(
    "Completed with issues",
  );
  await page
    .getByRole("button", { name: "Review errors", exact: true })
    .click();
  await expect(
    page.getByRole("checkbox", { name: "Maria", exact: true }),
  ).toBeDisabled();
  expect(writes).toHaveLength(1);
});
