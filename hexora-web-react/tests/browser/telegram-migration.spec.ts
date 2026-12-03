import { test, expect, type Page } from "@playwright/test";
async function setup(page: Page) {
  const writes: string[] = [];
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({
        accessToken: "fixture-access",
        refreshToken: "fixture-refresh",
      }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/auth/profile")
      return route.fulfill({ json: { _id: "u1", userName: "tester" } });
    if (url.pathname === "/api/users/me/preferences")
      return route.fulfill({ json: { locale: "en", themeMode: "light" } });
    if (url.pathname === "/api/groups/user/tester")
      return route.fulfill({ json: [{ _id: "g1", name: "One" }] });
    if (url.pathname.endsWith("/permissions"))
      return route.fulfill({
        json: {
          groupId: "g1",
          currentUserRole: "member",
          permissions: { canViewAllData: true, canManageBilling: false },
        },
      });
    if (url.pathname === "/api/telegram/account")
      return route.fulfill({
        json: {
          accounts: [
            {
              id: "a1",
              userId: "u1",
              status: "active",
              session: { isAuthorized: true },
            },
          ],
        },
      });
    if (url.pathname === "/api/telegram/chats")
      return route.fulfill({
        json: {
          chats: ["private", "group", "channel"].map((type, i) => ({
            chatId: String(i),
            userId: "u1",
            telegramAccountId: "a1",
            title: ["Maria", "Team", "News"][i],
            type,
            unreadCount: i === 1 ? 120 : 0,
            lastMessageAt: "2026-12-01T10:00:00Z",
            isAccessible: true,
          })),
        },
      });
    if (
      route.request().method() === "POST" &&
      url.pathname.includes("/telegram/chats/")
    ) {
      writes.push(route.request().postData() || "");
      return route.fulfill({
        status: 201,
        json: { message: { messageId: "21" } },
      });
    }
    if (url.pathname.endsWith("/messages"))
      return route.fulfill({
        json: {
          messages: [
            {
              messageId: "20",
              text: "Hello from Telegram",
              sender: { displayName: "Maria" },
              messageType: "messageText",
            },
          ],
          paging: { beforeMessageId: null, hasMoreHistory: false },
        },
      });
    return route.fulfill({ status: 404, json: {} });
  });
  await page.goto("./telegram");
  return writes;
}

test("filters, mobile detail, sending, attachments and isolated chat drafts", async ({
  page,
}, testInfo) => {
  const writes = await setup(page);
  await expect(
    page.getByRole("button", { name: "Maria", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Maria", exact: true }),
  ).toHaveCSS("display", "flex");
  await page.screenshot({
    path: `/tmp/hexora-telegram-${testInfo.project.name}.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: /Groups 1/ }).click();
  await expect(
    page.getByRole("button", { name: "Team", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Maria", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByLabel("120 unread")).toBeVisible();
  await page.getByRole("button", { name: /All 3/ }).click();
  await page.getByRole("button", { name: "Maria", exact: true }).click();
  await expect(page.getByText("Hello from Telegram")).toBeVisible();
  const composer = page.getByRole("textbox", { name: "Write a message…" });
  await composer.fill("Draft for Maria");
  if (testInfo.project.name === "mobile")
    await page.getByRole("button", { name: "Back to chats" }).click();
  await page.getByRole("button", { name: "Team", exact: true }).click();
  await expect(composer).toHaveValue("");
  if (testInfo.project.name === "mobile")
    await page.getByRole("button", { name: "Back to chats" }).click();
  await page.getByRole("button", { name: "Maria", exact: true }).click();
  await expect(composer).toHaveValue("Draft for Maria");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(composer).toHaveValue("");
  expect(JSON.parse(writes[0])).toEqual({
    accountId: "a1",
    text: "Draft for Maria",
  });
  await page
    .locator('input[type="file"]')
    .setInputFiles({
      name: "notes.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("notes"),
    });
  await expect(page.getByText("notes.txt", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Send file", exact: true }).click();
  await expect(page.getByText("notes.txt", { exact: true })).toHaveCount(0);
  expect(writes).toHaveLength(2);
  expect(writes[1]).toContain("notes.txt");
  if (testInfo.project.name === "mobile")
    await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("ambiguous send stays recoverable and locked against duplicate retry", async ({
  page,
}) => {
  await setup(page);
  let sends = 0;
  await page.route("**/api/telegram/chats/0/messages", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    sends++;
    return route.fulfill({ status: 503, json: { message: "Unavailable" } });
  });
  await page.getByRole("button", { name: "Maria", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Write a message…" })
    .fill("Keep this draft");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Sending could not be confirmed",
  );
  await expect(
    page.getByRole("textbox", { name: "Write a message…" }),
  ).toHaveValue("Keep this draft");
  await expect(
    page.getByRole("button", { name: "Send", exact: true }),
  ).toBeDisabled();
  expect(sends).toBe(1);
});

test("rejects foreign account before loading chats", async ({ page }) => {
  await setup(page);
  await page.route("**/api/telegram/account", (route) =>
    route.fulfill({
      json: {
        accounts: [
          {
            id: "foreign",
            userId: "another-user",
            status: "active",
            session: { isAuthorized: true },
          },
        ],
      },
    }),
  );
  await page.reload();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Search Telegram chats…" }),
  ).toHaveCount(0);
});

test("menu opens cached chats without waiting for provider sync, and sync failure retains them", async ({
  page,
}) => {
  await setup(page);
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page
    .getByRole("button", { name: "Close Telegram", exact: true })
    .click();
  const requests: string[] = [];
  await page.route("**/api/telegram/account", (route) =>
    route.fulfill({
      json: {
        accounts: [
          { id: "old", userId: "u1", status: "disconnected", session: null },
          {
            id: "ready",
            userId: "u1",
            status: "active",
            session: { isAuthorized: true },
          },
        ],
      },
    }),
  );
  await page.route("**/api/telegram/chats?**", (route) => {
    const url = new URL(route.request().url());
    requests.push(url.searchParams.get("refresh") || "");
    if (url.searchParams.get("refresh") === "true")
      return route.fulfill({ status: 503, json: {} });
    return route.fulfill({
      json: {
        chats: [
          {
            chatId: "cached",
            telegramAccountId: "ready",
            userId: "u1",
            title: "Cached conversation",
            isAccessible: true,
          },
        ],
      },
    });
  });
  await page.reload();
  await page.locator(".navigation-tree").getByRole("button", { name: "Telegram", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Cached conversation", exact: true }),
  ).toBeVisible();
  expect(requests).toEqual(["false"]);
  await page
    .locator(".telegram-search")
    .getByRole("button", { name: "Refresh" })
    .click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Cached conversation", exact: true }),
  ).toBeVisible();
  expect(requests).toEqual(["false", "true"]);
});

test("selected chat shows outgoing edited bubbles, replies and batches documents with budgets", async ({
  page,
}, testInfo) => {
  const writes = await setup(page);
  await page.route("**/api/telegram/account", (route) =>
    route.fulfill({
      json: {
        accounts: [
          {
            id: "a1",
            userId: "u1",
            telegramUserId: "777",
            status: "active",
            session: { isAuthorized: true },
          },
        ],
      },
    }),
  );
  await page.route((u) => u.pathname === "/api/telegram/chats/0/messages", (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    return route.fulfill({
      json: {
        messages: [
          {
            messageId: "31",
            timestamp: "2026-12-01T10:05:00Z",
            sender: { id: "user777", type: "user", displayName: "Me" },
            text: "Factura: El Castell\n1 Programador = 259.36",
            editTimestamp: "2026-12-01T10:06:00Z",
            messageType: "messageText",
          },
          {
            messageId: "30",
            timestamp: "2026-12-01T10:00:00Z",
            sender: { id: "55", type: "user", displayName: "Maria Lopez" },
            text: "Hello #team",
            messageType: "messageText",
          },
        ],
        paging: { beforeMessageId: null, hasMoreHistory: false },
      },
    });
  });
  await page.route((u) => u.pathname === "/api/presupuestos/group/g1", (route) =>
    route.fulfill({
      json: [
        {
          _id: "q1",
          groupId: "g1",
          presupuestoNumber: "P-001",
          clientName: "El Castell",
          status: "issued",
          totals: { total: 120 },
        },
      ],
    }),
  );
  await page.reload();
  await page.getByRole("button", { name: "Maria", exact: true }).click();
  const own = page.locator(".telegram-message[data-own]");
  await expect(own).toContainText("Factura: El Castell");
  await expect(own.locator(".telegram-meta")).toContainText("edited");
  await expect(own.locator(".telegram-sender-avatar")).toHaveCount(0);
  await expect(page.locator(".telegram-message:not([data-own])")).toContainText(
    "Maria Lopez",
  );
  await expect(page.locator(".telegram-tag")).toHaveText("#team");
  await page
    .getByRole("button", { name: "Reply: Maria Lopez", exact: true })
    .click();
  await expect(page.locator(".telegram-reply-preview")).toContainText(
    "Replying to Maria Lopez",
  );
  const composer = page.getByRole("textbox", { name: "Write a message…" });
  await expect(composer).toBeFocused();
  await composer.fill("Got it");
  await composer.press("Enter");
  expect(JSON.parse(writes[0])).toEqual({
    accountId: "a1",
    text: "Got it",
    replyToMessageId: "30",
  });
  await expect(page.locator(".telegram-reply-preview")).toHaveCount(0);
  await page.locator('.telegram-composer input[type="file"]').setInputFiles([
    { name: "a.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-a") },
    { name: "b.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-b") },
  ]);
  if (testInfo.project.name === "mobile") {
    await page.getByRole("button", { name: "Add attachment", exact: true }).click();
    await page.getByRole("menuitem", { name: "Budgets", exact: true }).click();
  } else
    await page.getByRole("button", { name: "Budgets", exact: true }).click();
  const picker = page.getByRole("dialog", { name: "Budgets" });
  await picker.getByRole("checkbox").check();
  await picker.getByRole("button", { name: "Attach", exact: true }).click();
  await expect(page.getByText("3 attachments", { exact: true })).toBeVisible();
  // Opening the attachment menu or picker must never submit the composer.
  expect(writes).toHaveLength(1);
  await page.screenshot({
    path: testInfo.outputPath(`telegram-selected-chat-${testInfo.project.name}.png`),
  });
  await page.getByRole("button", { name: "Send 3 files", exact: true }).click();
  await expect(page.getByText("3 attachments", { exact: true })).toHaveCount(0);
  expect(writes[1]).toContain('name="files"; filename="a.pdf"');
  expect(writes[1]).toContain('name="files"; filename="b.pdf"');
  expect(writes[1]).toContain('["q1"]');
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
});
