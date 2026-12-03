import {openToolbarFilters,closeToolbarFilters} from "./toolbar-helpers";
import { test, expect, type Page } from "@playwright/test";
async function fixture(page: Page, mode = "normal") {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    let data: unknown;
    if (url.pathname === "/api/auth/login")
      data = { accessToken: "fixture-access", refreshToken: "fixture-refresh" };
    else if (url.pathname === "/api/auth/profile")
      data = { _id: "u1", userName: "tester" };
    else if (url.pathname === "/api/users/me/preferences")
      data = { locale: "en", themeMode: "light" };
    else if (url.pathname === "/api/groups/user/tester")
      data = [
        { _id: "g1", name: "One" },
        { _id: "g2", name: "Two" },
      ];
    else if (url.pathname.endsWith("/permissions"))
      data = {
        groupId: url.pathname.split("/")[3],
        currentUserRole: "member",
        permissions: { canViewAllData: true, canManageBilling: false },
      };
    else if (url.pathname === "/api/telegram/account")
      data = {
        accounts:
          mode === "empty"
            ? []
            : ["a1", "a2"].map((id) => ({
                id,
                userId: "u1",
                accountLabel: id,
                status: mode === "disconnected" ? "disconnected" : "active",
                session: { isAuthorized: mode !== "disconnected" },
              })),
      };
    else if (url.pathname === "/api/telegram/chats")
      data = {
        chats: Array.from({ length: 55 }, (_, i) => ({
          chatId: String(i),
          userId: "u1",
          telegramAccountId: url.searchParams.get("accountId"),
          title: `${url.searchParams.get("accountId")} chat ${i}`,
          isAccessible: true,
          forum: { isForum: i === 0 },
        })),
      };
    else if (url.pathname.endsWith("/topics"))
      data = {
        chatId: "0",
        isForum: true,
        topics: [{ forumTopicId: "1", chatId: "0", name: "", isGeneral: true }],
        totalCount: 1,
        nextOffset: null,
      };
    else if (url.pathname.endsWith("/document"))
      return route.fulfill({
        contentType: "application/pdf",
        body: "%PDF-1.4 fixture",
      });
    else if (url.pathname.endsWith("/messages")) {
      const older = url.searchParams.has("beforeMessageId");
      data = {
        messages: [
          {
            messageId: older ? "1" : "20",
            timestamp: "2026-12-01T10:00:00Z",
            sender: { displayName: "Maria" },
            text: `${url.searchParams.get("accountId")} ${older ? "older" : "latest"} message`,
            messageType: older ? "messageText" : "messageDocument",
            media: older ? null : { fileName: "invoice.pdf" },
            attachments: [{ downloadUrl: "https://untrusted.invalid/private" }],
          },
        ],
        paging: { beforeMessageId: older ? "1" : "20", hasMoreHistory: !older },
      };
    } else return route.fulfill({ status: 404, json: {} });
    await route.fulfill({ json: data });
  });
  await page.addInitScript(() => {
    sessionStorage.setItem("hexora.react.session",JSON.stringify({accessToken:"fixture-access",refreshToken:"fixture-refresh"}));
    sessionStorage.setItem("hexora.react.business.u1","g1");
  });
  await page.goto("./telegram");
}

test("Telegram browses history, downloads securely and isolates accounts", async ({
  page,
}) => {
  await fixture(page);
  await openToolbarFilters(page);
  await page.locator(".telegram-account-menu summary").click();
  await expect(
    page.getByText("Personal integration", { exact: true }),
  ).toBeVisible();
  await openToolbarFilters(page);
  await page.locator(".telegram-account-menu summary").click();
  await closeToolbarFilters(page);
  await page.getByRole("button", { name: "a1 chat 0", exact: true }).click();
  await expect(
    page.getByText("a1 latest message", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("tab", { name: "General", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  const request = page.waitForRequest((r) =>
    r.url().includes("/messages/20/document"),
  );
  await page
    .getByRole("button", { name: "Preview PDF: invoice.pdf", exact: true })
    .click();
  // The authorized document endpoint is used; message-provided URLs never are.
  expect((await request).headers().authorization).toBe("Bearer fixture-access");
  const viewer = page.getByRole("dialog", { name: "invoice.pdf" });
  const download = page.waitForEvent("download");
  await viewer
    .getByRole("button", { name: "Download document · invoice.pdf", exact: true })
    .click();
  expect((await download).suggestedFilename()).toBe("invoice.pdf");
  await viewer.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Load older", exact: true }).click();
  await expect(
    page.getByText("a1 older message", { exact: true }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page.getByRole("tab", { name: "Telegram", exact: true }).click();
  await expect(
    page.getByText("a1 older message", { exact: true }),
  ).toBeVisible();
  await openToolbarFilters(page);
  await page.locator(".telegram-account-menu summary").click();
  await page.getByLabel("Telegram account", { exact: true }).selectOption("a2");
  await closeToolbarFilters(page);
  await expect(page.getByText("a1 older message", { exact: true })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "a2 chat 0", exact: true }).click();
  await expect(
    page.getByText("a2 latest message", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Business", { exact: true }).selectOption("g2");
  await expect(page.locator(".chat-conversation")).toHaveCount(0);
  await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("Telegram searches beyond the first chat page", async ({ page }) => {
  await fixture(page);
  await page
    .locator(".chat-directory")
    .getByRole("button", { name: "Next", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "a1 chat 54", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Search Telegram chats…").fill("chat 54");
  await expect(
    page.getByRole("button", { name: "a1 chat 54", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Search Telegram chats…").fill("absent");
  await expect(
    page.getByText(/No chats match/),
  ).toBeVisible();
});

test("Telegram missing authorization prevents chat requests", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/telegram/chats")) requests.push(r.url());
  });
  await fixture(page, "disconnected");
  await expect(
    page.getByText(
      "This account needs connection or authorization in current Hexora.",
    ),
  ).toBeVisible();
  expect(requests).toEqual([]);
});

test("Telegram rejects cross-account data and recovers", async ({ page }) => {
  await fixture(page, "empty");
  await expect(
    page.getByText("You have no connected Telegram accounts."),
  ).toBeVisible();
  await page.route("**/api/telegram/account", (r) =>
    r.fulfill({
      json: {
        accounts: [
          {
            id: "a1",
            userId: "someone-else",
            status: "active",
            session: { isAuthorized: true },
          },
        ],
      },
    }),
  );
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(
    page.getByRole("alert"),
  ).toBeVisible();
  await page.route("**/api/telegram/account", (r) =>
    r.fulfill({ json: { accounts: [] } }),
  );
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(
    page.getByText("You have no connected Telegram accounts."),
  ).toBeVisible();
});
