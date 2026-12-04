import { answerConfirmation } from './confirmation-test';
import { test, expect, type Page } from "@playwright/test";
async function setup(page: Page, mode = "normal") {
  const writes: { path: string; body: string }[] = [];
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  let status = "queued";
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  const job = () => ({
    id: "e1",
    userId: mode === "foreign" ? "u2" : "u1",
    telegramAccountId: "a1",
    chatId: "-1",
    status,
    exportFormat: "json",
    progress: {
      messagesScanned: 30,
      messagesExported: 20,
      filesDownloaded: 2,
      filesFailed: 1,
    },
    output: { archiveName: "chat.zip" },
  });
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url()),
      p = url.pathname;
    if (route.request().method() === "POST")
      writes.push({ path: p, body: route.request().postData() || "" });
    let data: unknown;
    if (p === "/api/auth/profile") data = { _id: "u1", userName: "tester" };
    else if (p === "/api/users/me/preferences")
      data = {
        locale: mode === "spanish" ? "es" : "en",
        themeMode: mode === "spanish" ? "dark" : "light",
        navigationDisplayMode: "iconsOnly",
      };
    else if (p === "/api/groups/user/tester")
      data = [{ _id: "g1", name: "One" }];
    else if (p.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: "member",
        permissions: { canViewAllData: true, canManageBilling: false },
      };
    else if (p === "/api/telegram/account")
      data = {
        accounts: ["a1", "a2"].map((id) => ({
          id,
          userId: "u1",
          accountLabel: id,
          status: "active",
          session: { isAuthorized: true },
        })),
      };
    else if (p === "/api/telegram/chats")
      data = {
        chats: [
          {
            chatId: "-1",
            userId: "u1",
            telegramAccountId: url.searchParams.get("accountId"),
            title: "Company forum",
            isAccessible: true,
            forum: { isForum: true },
          },
        ],
      };
    else if (p.endsWith("/topics")) {
      if (mode === "topicError")
        return route.fulfill({ status: 403, json: {} });
      const more = url.searchParams.has("offsetDate");
      data = {
        chatId: "-1",
        isForum: true,
        totalCount: 3,
        topics: more
          ? [
              {
                forumTopicId: "3",
                chatId: "-1",
                name: "Archived",
                isClosed: true,
              },
            ]
          : [
              {
                forumTopicId: "1",
                chatId: "-1",
                name: "General",
                unreadCount: 2,
              },
              { forumTopicId: "2", chatId: "-1", name: "Invoices" },
            ],
        nextOffset: more
          ? null
          : {
              offsetDate: 1,
              offsetMessageId: "20",
              offsetMessageThreadId: "2",
            },
      };
    } else if (p.endsWith("/messages") || p.endsWith("/documents"))
      data =
        route.request().method() === "POST"
          ? { message: { messageId: "sent" } }
          : {
              messages: [
                {
                  // Older pages carry older (distinct) Telegram message ids.
                  messageId: url.searchParams.has("beforeMessageId") ? "19" : "20",
                  text: `Topic ${url.searchParams.get("forumTopicId") || "all"} ${url.searchParams.has("beforeMessageId") ? "older" : "latest"}`,
                  messageType: "messageText",
                  topic: { forumTopicId: "1" },
                },
              ],
              paging: {
                beforeMessageId: "20",
                hasMoreHistory: !url.searchParams.has("beforeMessageId"),
              },
            };
    else if (p === "/api/telegram/exports") {
      if (mode === "unknown") return route.fulfill({ status: 500, json: {} });
      data = { export: job() };
    } else if (p.endsWith("/cancel")) {
      status = "cancel_requested";
      data = { export: job() };
    } else if (p.endsWith("/download"))
      return route.fulfill({
        contentType: "application/zip",
        body: "PK fixture archive",
      });
    else if (p === "/api/telegram/exports/e1") data = { export: job() };
    else return route.fulfill({ status: 404, json: {} });
    await route.fulfill({ json: data });
  });
  await page.goto("./telegram");
  await page
    .getByRole("button", { name: "Company forum", exact: true })
    .click();
  return {
    writes,
    errors,
    complete: () => {
      status = "completed";
    },
  };
}
/** Export lives in the conversation header's overflow menu (Flutter parity). */
async function openExport(page: Page, es = false) {
  await page
    .getByRole("button", {
      name: `${es ? "Más acciones" : "More actions"}: Company forum`,
      exact: true,
    })
    .click();
  await page
    .getByRole("menuitem", { name: es ? "Exportar chat" : "Export chat", exact: true })
    .click();
}
test("forum topics paginate, isolate drafts, send to selected topic and protect closed topics", async ({
  page,
}, info) => {
  const { writes, errors } = await setup(page);
  const tabs = page.getByRole("tablist", { name: "Chat topics" });
  // A forum always opens on a topic: the saved one or the first (General).
  await expect(tabs.getByRole("tab", { name: /General/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByText("Topic 1 latest", { exact: true })).toBeVisible();
  const composer = page.locator(".telegram-composer textarea");
  await composer.fill("Draft for general");
  await tabs.getByRole("tab", { name: /Invoices/ }).click();
  await expect(composer).toHaveValue("");
  await composer.fill("Invoice message");
  await page.locator(".telegram-composer button[type=submit]").click();
  expect(JSON.parse(writes[0].body)).toMatchObject({
    accountId: "a1",
    forumTopicId: "2",
    text: "Invoice message",
  });
  await tabs.getByRole("tab", { name: /General/ }).click();
  await expect(composer).toHaveValue("Draft for general");
  await page.getByRole("button", { name: "Load older", exact: true }).click();
  await expect(page.getByText("Topic 1 older", { exact: true })).toBeVisible();
  await tabs.getByRole("tab", { name: /Invoices/ }).press("ArrowLeft");
  await expect(tabs.getByRole("tab", { name: /General/ })).toBeFocused();
  await tabs.getByRole("tab", { name: /Invoices/ }).click();
  await expect(page.getByText("Topic 2 latest", { exact: true })).toBeVisible();
  await page.locator(".telegram-composer input[type=file]").setInputFiles({
    name: "topic.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("fixture"),
  });
  await expect(page.getByText("1 attachment", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Send file", exact: true }).click();
  expect(writes[1].body).toContain('name="forumTopicId"');
  expect(writes[1].body).toContain('name="file"');
  expect(writes[1].body).toContain("topic.txt");
  await page.getByRole("button", { name: "More topics", exact: true }).click();
  await tabs.getByRole("tab", { name: /Archived/ }).click();
  await expect(composer).toHaveCount(0);
  await expect(page.getByText("Topic 3 latest", { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath("forum-topics.png") });
  expect(errors).toEqual([]);
});
test("export starts explicitly, retains job, cancels and downloads a verified archive", async ({
  page,
}, info) => {
  const { writes, errors, complete } = await setup(page);
  await openExport(page);
  const dialog = page.getByRole("dialog", { name: "Export chat" });
  await dialog.getByLabel("From", { exact: true }).fill("2026-12-01");
  await dialog
    .getByLabel("Through (inclusive)", { exact: true })
    .fill("2026-12-02");
  await dialog.getByLabel("Message limit", { exact: true }).fill("1000");
  expect(writes).toEqual([]);
  await dialog
    .getByRole("button", { name: "Start export", exact: true })
    .click();
  await expect(
    dialog.getByRole("heading", { name: "Queued", exact: true }),
  ).toBeVisible();
  expect(JSON.parse(writes[0].body)).toMatchObject({
    chatId: "-1",
    accountId: "a1",
    exportFormat: "json",
    messageLimit: 1000,
    downloadFiles: true,
  });
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await openExport(page);
  await expect(
    dialog.getByRole("heading", { name: "Queued", exact: true }),
  ).toBeVisible();
  const feedbackDecision1 = answerConfirmation(page, 'dismiss');
  await dialog
    .getByRole("button", { name: "Cancel export", exact: true })
    .click();
  await feedbackDecision1;
  expect(writes).toHaveLength(1);
  const feedbackDecision2 = answerConfirmation(page, 'accept');
  await dialog
    .getByRole("button", { name: "Cancel export", exact: true })
    .click();
  await feedbackDecision2;
  await expect(
    dialog.getByRole("heading", {
      name: "Cancellation requested",
      exact: true,
    }),
  ).toBeVisible();
  complete();
  await expect(
    dialog.getByRole("heading", { name: "Completed", exact: true }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await dialog
    .getByRole("button", { name: "Download ZIP", exact: true })
    .click();
  expect((await download).suggestedFilename()).toBe("chat.zip");
  await page.screenshot({ path: info.outputPath("telegram-export.png") });
  await dialog.getByRole("button", {name:"Close",exact:true}).click();
  await page.reload();
  await page.getByRole("button",{name:"Company forum",exact:true}).click();
  await openExport(page);
  await expect(dialog.getByRole("heading",{name:"Completed",exact:true})).toBeVisible();
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await page.locator(".telegram-account-menu summary").click();
  await page.getByLabel("Telegram account", { exact: true }).selectOption("a2");
  await page.locator(".telegram-account-menu summary").click();
  await page
    .getByRole("button", { name: "Company forum", exact: true })
    .click();
  await expect(
    page.getByRole("tab", { name: /General/ }),
  ).toHaveAttribute("aria-selected", "true");
  await openExport(page);
  await expect(
    dialog.getByRole("button", { name: "Start export", exact: true }),
  ).toBeEnabled();
  expect(writes).toHaveLength(2);
  expect(errors).toEqual([]);
});
for (const mode of ["unknown", "foreign"])
  test(`export ${mode} result blocks duplicate submission`, async ({
    page,
  }) => {
    const { writes } = await setup(page, mode);
    await openExport(page);
    const dialog = page.getByRole("dialog");
    await dialog
      .getByRole("button", { name: "Start export", exact: true })
      .click();
    await expect(dialog.getByRole("alert")).toContainText(
      "could not be confirmed",
    );
    await expect(
      dialog.getByRole("button", { name: "Start export", exact: true }),
    ).toBeDisabled();
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await openExport(page);
    await expect(
      dialog.getByRole("button", { name: "Start export", exact: true }),
    ).toBeDisabled();
    expect(writes).toHaveLength(1);
  });
test("topic failure is recoverable without exposing a composer", async ({
  page,
}) => {
  await setup(page, "topicError");
  await expect(page.getByRole("alert")).toContainText(
    "Topics could not be loaded",
  );
  await expect(page.locator(".telegram-composer")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Retry", exact: true }),
  ).toBeEnabled();
});

test("Spanish dark export form supports keyboard dismissal and keeps filters", async ({
  page,
}, info) => {
  await setup(page, "spanish");
  await openExport(page, true);
  const dialog = page.getByRole("dialog", { name: "Exportar chat" });
  await dialog.getByLabel("Límite de mensajes", { exact: true }).fill("5000");
  await page.screenshot({ path: info.outputPath("export-spanish-dark.png") });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("button", {
      name: "Más acciones: Company forum",
      exact: true,
    }),
  ).toBeFocused();
  await openExport(page, true);
  await expect(
    dialog.getByLabel("Límite de mensajes", { exact: true }),
  ).toHaveValue("5000");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
