import { answerConfirmation, autoConfirm } from './confirmation-test';
import { test, expect, type Page } from "@playwright/test";
import { leaveAndReturn, toastText } from "./workspace-switch";

/** Recipients render as chips once committed; an uncommitted entry stays in the textbox. */
async function expectRecipients(page: Page, field: string, address: string) {
  const row = page.locator(".recipient-field").filter({ has: page.locator(".recipient-label", { hasText: new RegExp(`^${field}$`) }) });
  await expect(row.locator(".recipient-chip", { hasText: address }).or(row.getByRole("textbox", { name: field, exact: true }).and(page.locator(`[value="${address}"]`)))).toBeVisible();
}

for (const stale of [false, true]) test(`compose customer invoice PDFs with review and stale check (${stale})`, async ({ page }, info) => {
  const writes = await setup(page);
  let changed = false;
  const invoice = { _id: "inv1", groupId: "g1", clientId: "c1", clientName: "Customer One", invoiceNumber: "INV-1", status: "issued", total: 121, currency: "EUR", updatedAt: "v1" };
  await page.route("**/api/invoices/group/g1", route => route.fulfill({ json: [{ ...invoice, status: changed ? "draft" : "issued" }, { ...invoice, _id: "draft", invoiceNumber: "DRAFT-1", status: "draft" }] }));
  await page.route("**/api/clients?**", route => route.fulfill({ json: [{ _id: "c1", groupId: "g1", name: "Customer One", email: "customer@example.com" }] }));
  await page.getByRole("button", { name: "Compose", exact: true }).click();
  await page.getByRole("button", { name: "Selective", exact: true }).click();
  await page.getByRole("button", { name: /Customer One.*customer@example.com/ }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByLabel(/DRAFT-1/)).toHaveCount(0);
  await page.getByRole("checkbox", { name: /INV-1 · Customer One/ }).check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("button", { name: "Preview PDF INV-1", exact: true })).toBeVisible();
  await expectRecipients(page, "To", "customer@example.com");
  if (!stale) await page.screenshot({ path: info.outputPath("invoice-email-compose.png") });
  await page.getByRole("textbox", { name: "Subject", exact: true }).fill("Your invoice");
  await page.getByRole("textbox", { name: "Message", exact: true }).fill("Please find your invoice attached.");
  await page.getByRole("button", { name: "Manual", exact: true }).click();
  await expect(page.getByRole("button", { name: "Review invoice PDFs", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Selective", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Message", exact: true })).toHaveValue("Please find your invoice attached.");
  await leaveAndReturn(page, /^Emails(?: Unsaved)?$/);
  await expect(page.getByRole("button", { name: "Remove invoice INV-1", exact: true })).toBeVisible();
  const feedbackDecision1 = answerConfirmation(page, 'dismiss', "INV-1 (Customer One)");
  await page.getByRole("button", { name: "Review and send", exact: true }).click();
  await feedbackDecision1;
  expect(writes.filter(row => row.path === "/api/mail/send")).toHaveLength(0);
  changed = stale;
  const feedbackDecision2 = answerConfirmation(page, 'accept');
  await page.getByRole("button", { name: "Review and send", exact: true }).click();
  await feedbackDecision2;
  if (stale) {
    await expect(page.getByRole("status")).toContainText("request failed");
    expect(writes.filter(row => row.path === "/api/mail/send")).toHaveLength(0);
    await expect(page.getByRole("button", { name: "Remove invoice INV-1", exact: true })).toBeVisible();
  } else {
    await expect(toastText(page, "accepted for sending")).toBeVisible();
    await expect(page.locator(".mail-console")).toBeVisible();
    expect(writes.find(row => row.path === "/api/mail/send")?.body).toMatchObject({ groupId: "g1", to: ["customer@example.com"], invoiceIds: ["inv1"], attachInvoicePdf: true, includeInvoiceLinks: false });
  }
});

test("compose rejects invoice attachments from another business", async ({ page }) => {
  const writes = await setup(page);
  await page.route("**/api/invoices/group/g1", route => route.fulfill({ json: [{ _id: "foreign", groupId: "g2", invoiceNumber: "PRIVATE", status: "issued" }] }));
  await page.route("**/api/clients?**", route => route.fulfill({ json: [] }));
  await page.getByRole("button", { name: "Compose", exact: true }).click();
  await page.getByRole("button", { name: "Selective", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Could not load customers or invoices");
  await expect(page.getByText("PRIVATE", { exact: true })).toHaveCount(0);
  expect(writes).toHaveLength(0);
});
async function setup(
  page: Page,
  options: { send?: "fail" | "uncertain"; locale?: string } = {},
) {
  const writes: { path: string; body: Record<string, unknown> }[] = [];
  let reject = options.send === "fail";
  let unread = true,
    folder = "INBOX";
  let templates: Record<string, unknown>[] = [
    {
      id: "tpl1",
      name: "Payment reminder",
      subject: "Reminder",
      text: "Please review your account.",
      html: null,
      isDefault: true,
      category: "invoice_single",
      documentType: "invoice",
      documentMode: "single",
      locale: "en",
    },
  ];
  let footers: Record<string, unknown>[] = [
    {
      id: "f1",
      name: "Business signature",
      text: "The team",
      html: null,
      isDefault: true,
    },
  ];
  const account = {
    configured: true,
    groupId: "g1",
    emailAddress: "office@example.com",
    displayName: "Office",
    imapHost: "imap.example.com",
    imapPort: 993,
    imapSecure: true,
    imapUser: "office@example.com",
    smtpHost: "smtp.example.com",
    smtpPort: 465,
    smtpSecure: true,
    smtpUser: "office@example.com",
  };
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname;
    let data: unknown;
    if (request.method() !== "GET") {
      const body = request.postData() ? request.postDataJSON() : {};
      writes.push({ path, body });
      if (
        path === "/api/mail/send" ||
        path.endsWith("/reply") ||
        path.endsWith("/forward")
      ) {
        if (reject) {
          reject = false;
          return route.fulfill({ status: 403, json: { message: "Denied" } });
        }
        data =
          options.send === "uncertain"
            ? { ok: true, inProgress: true }
            : { ok: true, messageId: "sent1" };
      } else if (path === "/api/mail/account") {
        Object.assign(account, body);
        data = account;
      } else if (path.endsWith("/account/sync")) data = { ok: true };
      else if (path.startsWith("/api/mail/messages/")) {
        const action = path.split("/").at(-1);
        if (action === "read") unread = false;
        if (action === "unread") unread = true;
        if (action === "archive") folder = "Archive";
        data = { ok: true };
      } else if (path === "/api/mail/footers/preview")
        data = { previewHtml: `<p>${body.text}</p>` };
      else if (
        path.startsWith("/api/mail/templates") ||
        path.startsWith("/api/mail/footers")
      ) {
        const isTemplate = path.includes("templates"),
          base = isTemplate ? "/api/mail/templates" : "/api/mail/footers";
        let list = isTemplate ? templates : footers;
        if (request.method() === "DELETE") {
          list = list.filter((i) => i.id !== path.split("/").at(-1));
          data = { ok: true };
        } else {
          const id = path === base ? "created" : path.split("/").at(-1)!;
          const record = { ...body, id };
          list = [...list.filter((i) => i.id !== id), record];
          data = record;
        }
        if (isTemplate) templates = list;
        else footers = list;
      } else if (path === "/api/blob/users/me/upload-sas")
        data = {
          uploadUrl:
            "https://fixture.blob.core.windows.net/files/users/u1/a?sig=fixture",
          blobName: "users/u1/a",
        };
      else return route.fulfill({ status: 404, json: {} });
    } else if (path === "/api/auth/profile")
      data = { _id: "u1", userName: "tester" };
    else if (path === "/api/users/me/preferences")
      data = {
        locale: options.locale || "en",
        themeMode: options.locale ? "dark" : "light",
        navigationDisplayMode: "iconsOnly",
      };
    else if (path === "/api/groups/user/tester")
      data = [
        { _id: "g1", name: "Mail business", features: { premiumEmail: true } },
      ];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: true },
      };
    else if (path === "/api/mail/threads")
      data = {
        results: [
          {
            threadKey: "thread1",
            latestMessageId: "m2",
            latestDate: "2026-12-02T10:00:00Z",
            subject: "Invoice question",
            participants: ["customer@example.com"],
            messageCount: 2,
            unreadCount: unread ? 2 : 0,
          },
        ],
        nextCursor: null,
      };
    else if (path === "/api/mail/threads/thread1")
      data = {
        threadKey: "thread1",
        messages: [
          {
            id: "m1",
            folder: "INBOX",
            subject: "Invoice question",
            from_address: "customer@example.com",
            reply_to: "replies@example.com",
            to_address: "office@example.com",
            date: "2026-12-01T10:00:00Z",
            text_body: "Please check the attached document",
            unread,
            attachments: [{ id: "a1", filename: "invoice.pdf", size: 10 }],
          },
          {
            id: "m2",
            folder,
            subject: "Follow-up",
            from_address: "customer@example.com",
            to_address: "office@example.com",
            date: "2026-12-02T10:00:00Z",
            text_body: "Follow-up text",
            html_body:
              '<script>parent.document.body.dataset.mailScript="ran"</script><img src="https://tracker.invalid/pixel"><p>Formatted email</p>',
            unread,
            attachments: [],
          },
        ],
      };
    else if (path === "/api/mail/attachments/a1")
      return route.fulfill({
        contentType: "application/pdf",
        body: "%PDF-1.4 fixture",
      });
    else if (path === "/api/mail/account") data = account;
    else if (path === "/api/mail/templates") data = { items: templates };
    else if (path === "/api/mail/footers")
      data = { items: footers, systemDefault: null };
    else return route.fulfill({ status: 404, json: {} });
    await route.fulfill({ json: data });
  });
  await page.route(
    "https://fixture.blob.core.windows.net/**",
    async (route) => {
      expect(route.request().headers().authorization).toBeUndefined();
      await route.fulfill({ status: 201, body: "" });
    },
  );
  await page.goto("./emails");
  return writes;
}

test("selective composer searches customers, hides inactive rows and handles missing email", async ({ page }, info) => {
  await setup(page);
  await page.route("**/api/clients?**", route => route.fulfill({ json: [
    { _id: "active", groupId: "g1", name: "Active customer", isActive: true, email: "active@example.com" },
    { _id: "inactive", groupId: "g1", name: "Inactive customer", isActive: false, email: "inactive@example.com" },
    { _id: "missing", groupId: "g1", name: "Missing email customer", isActive: true },
  ] }));
  await page.route("**/api/invoices/group/g1", route => route.fulfill({ json: [] }));
  await page.getByRole("button", { name: "Compose", exact: true }).click();
  await page.getByRole("button", { name: "Selective", exact: true }).click();
  await expect(page.getByRole("button", { name: /Active customer.*active@example.com/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Inactive customer/ })).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Hide inactive customers", exact: true }).uncheck();
  await expect(page.getByRole("button", { name: /Inactive customer/ })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search customers", exact: true }).fill("Missing");
  await expect(page.getByRole("button", { name: /Active customer.*active@example.com/ })).toHaveCount(0);
  await page.getByRole("button", { name: /Missing email customer/ }).click();
  await expect(page.getByRole("button", { name: "Review and send", exact: true })).toBeDisabled();
  await page.screenshot({ path: info.outputPath("selective-customer-step.png") });
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByText("No issued invoices match.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "Manual", exact: true }).click();
  await expect(page.getByText("Manual recipients", { exact: true })).toBeVisible();
  await expect(page.locator(".mail-compose-selection")).toHaveCount(0);
});
const openThread = async (page: Page) =>
  page
    .getByRole("button", { name: /customer@example.com.*Invoice question/ })
    .click();
/** Desktop uses section tabs; phones use the email menu and a Mailbox back action. */
const nav = (page: Page, name: string) => ({
  click: async () => {
    await expect(page.locator(".mail-workspace > .toolbar").first()).toBeVisible();
    const tab = page.locator(".mail-workspace > .toolbar").getByRole("button", { name, exact: true });
    if (await tab.isVisible()) return tab.click();
    if (name === "Mailbox") {
      const back = page.locator(".mail-navigation").getByRole("button", { name: "Mailbox", exact: true });
      if (await back.isVisible()) await back.click();
      return;
    }
    const back = page.locator(".mail-navigation").getByRole("button", { name: "Mailbox", exact: true });
    if (await back.isVisible()) await back.click();
    await page.getByRole("button", { name: "Email settings", exact: true }).click();
    await page.getByRole("menuitem", { name, exact: true }).click();
  },
});

test("mail message actions, reply, forward, attachment download and isolated HTML", async ({
  page,
}) => {
  const writes = await setup(page);
  await autoConfirm(page);
  const remote: string[] = [];
  await page.route("https://tracker.invalid/**", async (route) => {
    remote.push(route.request().url());
    await route.abort();
  });
  await openThread(page);
  await page
    .getByRole("button", { name: "View formatted email", exact: true })
    .click();
  await expect(
    page
      .frameLocator('iframe[title="Email content: Follow-up"]')
      .getByText("Formatted email"),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.body.dataset.mailScript),
  ).toBeUndefined();
  expect(remote).toEqual([]);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "invoice.pdf", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("invoice.pdf");
  await page
    .locator(".mail-reading-toolbar")
    .getByRole("button", { name: "Mark read", exact: true })
    .click();
  await expect
    .poll(() => writes.filter((i) => i.path.endsWith("/read")).length)
    .toBe(2);
  await page
    .locator(".mail-message")
    .first()
    .getByRole("button", { name: "Reply", exact: true })
    .click();
  await expectRecipients(page, "To", "replies@example.com");
  await page
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("Thanks for checking");
  await page.getByRole("checkbox", { name: "invoice.pdf" }).check();
  await page
    .getByRole("button", { name: "Review and send", exact: true })
    .click();
  await expect(toastText(page, "accepted for sending")).toBeVisible();
  await expect(page.locator(".mail-console")).toBeVisible();
  expect(writes.at(-1)).toMatchObject({
    path: "/api/mail/messages/m1/reply",
    body: { groupId: "g1", text: "Thanks for checking", attachments: ["a1"] },
  });
  await page
    .locator(".mail-message")
    .last()
    .getByRole("button", { name: "Forward", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "To", exact: true })
    .fill("finance@example.com");
  await page
    .getByRole("checkbox", { name: "Include original attachments" })
    .check();
  await page
    .getByRole("button", { name: "Review and send", exact: true })
    .click();
  await expect(page.locator(".mail-console")).toBeVisible();
  expect(writes.at(-1)).toMatchObject({
    path: "/api/mail/messages/m2/forward",
    body: { to: ["finance@example.com"], includeOriginalAttachments: true },
  });
  await page
    .getByRole("button", { name: "Archive latest message", exact: true })
    .click();
  await expect
    .poll(() => writes.at(-1)?.path)
    .toBe("/api/mail/messages/m2/archive");
});

test("compose validates, applies templates, uploads attachments, retains failed sends and tab drafts", async ({
  page,
}) => {
  const writes = await setup(page, { send: "fail" });
  await autoConfirm(page);
  await page.getByRole("button", { name: "Compose", exact: true }).click();
  await expect(page.getByRole("button", { name: "Review and send", exact: true })).toBeDisabled();
  expect(writes).toEqual([]);
  await page
    .getByRole("textbox", { name: "To", exact: true })
    .fill("customer@example.com");
  await page.getByRole("button", { name: "Cc/Bcc", exact: true }).click();
  await page
    .getByRole("textbox", { name: "CC", exact: true })
    .fill("copy@example.com");
  await page
    .getByRole("textbox", { name: "BCC", exact: true })
    .fill("private@example.com");
  await page.getByRole("button", { name: "Use template", exact: true }).click();
  await page.getByRole("menuitem", { name: "Payment reminder", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Subject", exact: true }),
  ).toHaveValue("Reminder");
  await leaveAndReturn(page, /^Emails(?: Unsaved)?$/);
  await expect(
    page.getByRole("textbox", { name: "Message", exact: true }),
  ).toHaveValue("Please review your account.");
  await page.getByLabel("Add attachment (up to 10 MB)").setInputFiles({
    name: "memo.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF memo"),
  });
  await expect(page.getByRole("status")).toHaveText("Attachment uploaded.");
  await expect(toastText(page, "Attachment uploaded.")).toBeVisible();
  await page
    .getByRole("button", { name: "Review and send", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("request failed");
  await expectRecipients(page, "To", "customer@example.com");
  await page
    .getByRole("button", { name: "Review and send", exact: true })
    .click();
  await expect(toastText(page, "accepted for sending")).toBeVisible();
  await expect(page.locator(".mail-console")).toBeVisible();
  expect(writes.at(-1)).toMatchObject({
    path: "/api/mail/send",
    body: {
      groupId: "g1",
      to: ["customer@example.com"],
      cc: ["copy@example.com"],
      bcc: ["private@example.com"],
      subject: "Reminder",
      attachments: [{ storageKey: "users/u1/a", filename: "memo.pdf" }],
    },
  });
});

test("uncertain send blocks duplicates and preserves draft across tab changes", async ({
  page,
}) => {
  const writes = await setup(page, { send: "uncertain" });
  await autoConfirm(page);
  await page.getByRole("button", { name: "Compose", exact: true }).click();
  await page
    .getByRole("textbox", { name: "To", exact: true })
    .fill("customer@example.com");
  await page
    .getByRole("textbox", { name: "Subject", exact: true })
    .fill("Check");
  await page
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("Keep this draft");
  await page
    .getByRole("button", { name: "Review and send", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "could not be confirmed",
  );
  await expect(
    page.getByRole("button", { name: "Review and send", exact: true }),
  ).toBeDisabled();
  await leaveAndReturn(page, /^Emails(?: Unsaved)?$/);
  await expect(
    page.getByRole("button", { name: "Review and send", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("textbox", { name: "Message", exact: true }),
  ).toHaveValue("Keep this draft");
  expect(writes.length).toBe(1);
});

test("account verification and sync keep passwords out of stored drafts", async ({
  page,
}) => {
  const writes = await setup(page);
  await autoConfirm(page);
  await nav(page, "Email account").click();
  await expect(
    page.getByRole("textbox", { name: "Email address", exact: true }),
  ).toHaveValue("office@example.com");
  await page.getByLabel("IMAP password", { exact: true }).fill("imap-secret");
  await page.getByLabel("SMTP password", { exact: true }).fill("smtp-secret");
  await page
    .getByRole("button", { name: "Verify and save", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("verified and saved");
  expect(writes.at(-1)).toMatchObject({
    path: "/api/mail/account",
    body: {
      groupId: "g1",
      imapPassword: "imap-secret",
      smtpPassword: "smtp-secret",
      imapPort: 993,
      smtpPort: 465,
    },
  });
  await expect(page.getByLabel("IMAP password", { exact: true })).toHaveValue(
    "",
  );
  expect(
    await page.evaluate(() =>
      JSON.stringify({ ...sessionStorage, ...localStorage }),
    ),
  ).not.toContain("secret");
  await page.getByRole("button", { name: "Sync mailbox", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("synchronized");
});

test("templates and signatures create, preview, update and delete", async ({
  page,
}) => {
  const writes = await setup(page);
  await autoConfirm(page);
  await nav(page, "Templates").click();
  await page.getByRole("button", { name: "New", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Name", exact: true })
    .fill("New template");
  await page
    .getByRole("textbox", { name: "Subject", exact: true })
    .fill("Hello");
  await page
    .getByRole("textbox", { name: "Text", exact: true })
    .fill("Reusable text");
  await page
    .getByRole("combobox", { name: "Document purpose", exact: true })
    .selectOption("receipt_multiple");
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("es");
  await page.getByRole("checkbox", { name: "Use as default" }).check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");
  expect(writes.at(-1)?.body).toMatchObject({
    groupId: "g1",
    category: "receipt_multiple",
    locale: "es",
    isDefault: true,
  });
  await page
    .getByRole("textbox", { name: "Name", exact: true })
    .fill("Updated template");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect
    .poll(() => writes.at(-1)?.path)
    .toBe("/api/mail/templates/created");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Name", exact: true }),
  ).toHaveCount(0);
  await nav(page, "Signatures").click();
  await page.getByRole("button", { name: "New", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Name", exact: true })
    .fill("My signature");
  await page
    .getByRole("textbox", { name: "Text", exact: true })
    .fill("Regards from the team");
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(
    page
      .frameLocator('iframe[title="Preview"]')
      .getByText("Regards from the team"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");
  expect(writes.at(-1)?.path).toBe("/api/mail/footers");
});

test("Spanish dark email and compose layouts fit the viewport", async ({
  page,
}) => {
  await setup(page, { locale: "es" });
  await openThread(page);
  await page.screenshot({
    path: test.info().outputPath("mail-dark.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Redactar", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Nuevo correo" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath("compose-dark.png"),
    fullPage: true,
  });
});

test("move actions require confirmation and apply only to the latest message", async ({
  page,
}) => {
  const writes = await setup(page);
  const dismissDecision = answerConfirmation(page, 'dismiss');
  await openThread(page);
  await page
    .getByRole("button", { name: "Move latest to trash", exact: true })
    .click();
  await dismissDecision;
  expect(writes).toEqual([]);
  await autoConfirm(page);
  await page
    .getByRole("button", { name: "Move latest to trash", exact: true })
    .click();
  await expect
    .poll(() => writes.at(-1)?.path)
    .toBe("/api/mail/messages/m2/trash");
  await openThread(page);
  await page
    .getByRole("button", { name: "Mark latest as spam", exact: true })
    .click();
  await expect
    .poll(() => writes.at(-1)?.path)
    .toBe("/api/mail/messages/m2/spam");
});

test("failed attachment uploads retain the editable message without locking sending", async ({
  page,
}) => {
  await setup(page);
  await page.route("https://fixture.blob.core.windows.net/**", (route) =>
    route.fulfill({ status: 500, body: "failed" }),
  );
  await page.getByRole("button", { name: "Compose", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("Retain my message");
  await page.getByLabel("Add attachment (up to 10 MB)").setInputFiles({
    name: "memo.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF memo"),
  });
  await expect(page.getByRole("status")).toContainText("request failed");
  await expect(
    page.getByRole("textbox", { name: "Message", exact: true }),
  ).toBeEnabled();
  await expect(
    page.getByRole("textbox", { name: "Message", exact: true }),
  ).toHaveValue("Retain my message");
});

test("template library has readable categories, recoverable search and guarded return", async ({page},info) => {
  const writes = await setup(page);
  await nav(page,"Templates").click();
  await expect(page.getByText("Invoice · Single · EN",{exact:true})).toBeVisible();
  await expect(page.getByText("invoice_single",{exact:true})).toHaveCount(0);
  await page.screenshot({path:info.outputPath("template-library.png")});
  const search=page.getByRole("textbox",{name:"Search saved content",exact:true});
  await search.fill("no matching record");
  await expect(page.getByText("No matches. Try another name or document type.",{exact:true})).toBeVisible();
  await search.fill("Invoice");
  await page.getByRole("button",{name:/Payment reminder/}).click();
  await page.getByRole("textbox",{name:"Name",exact:true}).fill("Unsaved name");
  const feedbackDecision3 = answerConfirmation(page, 'dismiss');
  await page.getByRole("button",{name:"Back to library",exact:true}).click();
  await feedbackDecision3;
  await expect(page.getByRole("textbox",{name:"Name",exact:true})).toHaveValue("Unsaved name");
  const feedbackDecision4 = answerConfirmation(page, 'accept');
  await page.getByRole("button",{name:"Back to library",exact:true}).click();
  await feedbackDecision4;
  await expect(search).toHaveValue("Invoice");
  expect(writes).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

for (const width of [320, 360, 390, 430, 768, 1440]) test(`compact inbox and composer fit ${width}px`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: width < 700 ? 760 : 900 });
  await setup(page);
  await autoConfirm(page);
  await page.route("**/api/invoices/group/g1", route => route.fulfill({ json: [{ _id: "inv1", groupId: "g1", clientId: "c1", clientName: "Customer One", invoiceNumber: "INV-1", status: "issued", total: 121, currency: "EUR", updatedAt: "v1", issueDate: "2026-12-01" }] }));
  await page.route("**/api/clients?**", route => route.fulfill({ json: [
    { _id: "c1", groupId: "g1", name: "Customer One", email: "customer@example.com" },
    { _id: "c2", groupId: "g1", name: "Missing email customer" },
  ] }));
  const phone = width <= 700;
  const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  // Inbox: no duplicated visible heading, compact rows, secondary actions in one menu.
  await expect(page.locator(".mail-workspace > .page-heading")).toHaveCount(0);
  const row = page.locator(".mail-row").first();
  await expect(row).toBeVisible();
  expect((await row.boundingBox())!.height).toBeLessThanOrEqual(72);
  await expect(page.locator(".compact-page-toolbar").getByRole("button", { name: "Refresh", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "More actions: Email", exact: true }).click();
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem", { name: "Refresh", exact: true })).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: "Templates", exact: true })).toHaveCount(0);
  await page.keyboard.press("Escape");
  // Phones: account, signatures and templates live in a dedicated settings menu.
  await expect(page.getByRole("button", { name: "Email settings", exact: true })).toHaveCount(phone ? 1 : 0);
  if (phone) {
    await page.getByRole("button", { name: "Email settings", exact: true }).click();
    for (const name of ["Email account", "Signatures", "Templates"])
      await expect(page.getByRole("menu").getByRole("menuitem", { name, exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
  }
  if (phone) await expect(page.locator(".mail-compose-fab")).toBeVisible();
  else {
    const tabs = page.locator(".mail-tabs");
    expect(await tabs.evaluate(el => el.scrollHeight <= 60)).toBe(true);
  }
  expect(await noOverflow()).toBe(true);
  await page.screenshot({ path: info.outputPath(`inbox-${width}.png`) });
  // Composer: contextual header keeps Send reachable; Cc/Bcc collapsed; chips validate.
  await page.getByRole("button", { name: "Compose", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "New email", exact: true })).toBeVisible();
  const header = page.locator(".mail-compose-header");
  await expect(header.getByRole("button", { name: "Review and send", exact: true })).toBeVisible();
  await expect(header.getByRole("button", { name: "Attach file", exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "CC", exact: true })).toHaveCount(0);
  const to = page.getByRole("textbox", { name: "To", exact: true });
  await to.fill("not-an-email");
  await to.press("Enter");
  await expect(page.locator(".recipient-chip[data-invalid]")).toHaveText("not-an-email");
  await expect(page.locator(".recipient-error")).toBeVisible();
  await page.getByRole("button", { name: "Remove not-an-email", exact: true }).click();
  await to.fill("ok@example.com");
  await to.press("Enter");
  await expect(page.locator(".recipient-chip")).toHaveText("ok@example.com");
  // Duplicate attachments are refused.
  const file = { name: "memo.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF memo") };
  await page.getByLabel("Add attachment (up to 10 MB)").setInputFiles(file);
  await expect(page.locator(".attachment-chip")).toHaveCount(1);
  await page.getByLabel("Add attachment (up to 10 MB)").setInputFiles(file);
  await expect(page.getByText("This file is already attached.")).toBeVisible();
  await expect(page.locator(".attachment-chip")).toHaveCount(1);
  await expect.poll(noOverflow).toBe(true); // toasts slide in from the edge
  await page.screenshot({ path: info.outputPath(`compose-${width}.png`) });
  // Selective flow: compact stepper, full-width steps on phones, no nested scrolling.
  await page.getByRole("button", { name: "Selective", exact: true }).click();
  await expect(page.locator(".compact-stepper")).toBeVisible();
  await expect(page.getByRole("button", { name: /Missing email customer/ })).toContainText("No registered email");
  if (phone) {
    const selection = (await page.locator(".mail-compose-selection").boundingBox())!;
    expect(selection.width).toBeGreaterThan(width - 60);
    expect(await page.locator(".mail-customer-list").evaluate(el => getComputedStyle(el).overflowY)).toBe("visible");
  }
  await page.getByRole("button", { name: /Customer One.*customer@example.com/ }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("checkbox", { name: /INV-1 · Customer One/ }).check();
  await expect(page.locator(".mail-picker-count")).toHaveText("1 of 25 selected");
  // Phones: the Documents step owns the screen; message fields return on Review.
  if (phone) {
    await expect(page.locator(".mail-compose-main")).toBeHidden();
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(page.locator(".mail-review-summary")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Subject", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Back", exact: true }).click();
  }
  // Going back keeps the customer and documents.
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("button", { name: /Customer One.*customer@example.com/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: /INV-1 · Customer One/ })).toBeChecked();
  expect(await noOverflow()).toBe(true);
  await page.screenshot({ path: info.outputPath(`selective-${width}.png`), fullPage: true });
});

test("changing customer asks before removing other invoices; review summarises the email", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 640 });
  const writes = await setup(page);
  const invoice = { groupId: "g1", status: "issued", total: 121, currency: "EUR", updatedAt: "v1", issueDate: "2026-12-01" };
  await page.route("**/api/invoices/group/g1", route => route.fulfill({ json: [
    { ...invoice, _id: "inv1", clientId: "c1", clientName: "Customer One", invoiceNumber: "INV-1" },
    { ...invoice, _id: "inv2", clientId: "c2", clientName: "Customer Two", invoiceNumber: "INV-2" },
  ] }));
  await page.route("**/api/clients?**", route => route.fulfill({ json: Array.from({ length: 30 }, (_, i) => ({
    _id: `c${i + 1}`, groupId: "g1", name: i === 0 ? "Customer One" : i === 1 ? "Customer Two" : `Customer ${i + 1}`, email: `c${i + 1}@example.com`,
  })) }));
  await page.getByRole("button", { name: "Compose", exact: true }).click();
  await page.getByRole("button", { name: "Selective", exact: true }).click();
  // Short desktop viewport: the step footer stays reachable inside the workspace.
  const footer = page.locator(".mail-picker-footer");
  await expect(footer).toBeInViewport();
  await page.getByRole("button", { name: /Customer One.*c1@example.com/ }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("checkbox", { name: /INV-1 · Customer One/ }).check();
  await expect(page.locator(".status-badge[data-status='issued']").first()).toHaveText("Issued");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  // Cancelling keeps the customer, recipient and invoice.
  const cancel = answerConfirmation(page, "dismiss", "INV-1");
  await page.getByRole("button", { name: /Customer Two.*c2@example.com/ }).click();
  await cancel;
  await expect(page.getByRole("button", { name: /Customer One.*c1@example.com/ })).toHaveAttribute("aria-pressed", "true");
  await expectRecipients(page, "To", "c1@example.com");
  const accept = answerConfirmation(page, "accept", "INV-1");
  await page.getByRole("button", { name: /Customer Two.*c2@example.com/ }).click();
  await accept;
  await expectRecipients(page, "To", "c2@example.com");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.locator(".mail-picker-count")).toHaveText("0 of 25 selected");
  await page.getByRole("checkbox", { name: /INV-2 · Customer Two/ }).check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const summary = page.locator(".mail-review-summary");
  await expect(summary).toContainText("c2@example.com");
  await expect(summary).toContainText("No subject yet");
  await expect(summary).toContainText("1 invoice PDF(s)");
  await expect(page.locator(".mail-review-documents > li")).toHaveCount(1);
  expect(writes).toEqual([]);
});

test("returning from the composer restores the inbox scroll position", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 640 });
  await setup(page);
  await page.route("**/api/mail/threads?**", route => route.fulfill({ json: { nextCursor: null, results: Array.from({ length: 25 }, (_, i) => ({
    threadKey: `t${i}`, latestMessageId: `m${i}`, latestDate: "2026-12-02T10:00:00Z", subject: `Subject ${i}`, participants: [`p${i}@example.com`], messageCount: 1, unreadCount: 0,
  })) } }));
  await page.reload();
  await expect(page.locator(".mail-row")).toHaveCount(25);
  // Desktop scrolls the list; touch/narrow layouts scroll the page (workspace content or window).
  const position = () => page.evaluate(() => {
    const list = document.querySelector(".mail-list")!;
    const host = document.querySelector(".workspace-content")!;
    return list.scrollHeight > list.clientHeight ? list.scrollTop : host.scrollHeight > host.clientHeight ? host.scrollTop : scrollY;
  });
  await page.evaluate(() => {
    const list = document.querySelector(".mail-list")!;
    const host = document.querySelector(".workspace-content")!;
    if (list.scrollHeight > list.clientHeight) list.scrollTop = 600;
    else if (host.scrollHeight > host.clientHeight) host.scrollTop = 600;
    else scrollTo(0, 600);
  });
  await expect.poll(position).toBeGreaterThan(0);
  const scrolled = await position();
  await page.locator(".mail-compose-fab, .compact-page-toolbar button:has-text('Compose')").first().click();
  await page.getByRole("button", { name: "Close composer", exact: true }).click();
  await expect(page.locator(".mail-row")).toHaveCount(25);
  await expect.poll(position).toBe(scrolled);
});
