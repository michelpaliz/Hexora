import { test, expect, type Page } from "@playwright/test";

/** A long, paginated, multi-day history with grouped runs and a deleted message. */
function history() {
  const rows = [];
  for (let i = 0; i < 40; i++) {
    const sender = Math.floor(i / 3) % 2 === 0 ? "u2" : "u1";
    const day = i < 20 ? 1 : 2;
    rows.push({
      id: `m${String(i).padStart(2, "0")}`,
      conversationId: "c3",
      senderId: sender,
      senderName: sender === "u1" ? "Tester" : "Maria",
      body:
        i === 25
          ? "A longer message that should wrap naturally inside its bubble without stretching across the whole conversation area, keeping a comfortable reading width for everyone in the team."
          : `Message ${i}`,
      createdAt: new Date(Date.UTC(2026, 11, day, 9, i)).toISOString(),
      isDeleted: i === 31,
    });
  }
  return rows;
}

async function setup(page: Page) {
  const state = { rows: history(), writes: [] as unknown[] };
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace("/api", "");
    let data: unknown = {};
    if (path === "/auth/profile") data = { _id: "u1", userName: "tester" };
    else if (path === "/users/me/preferences")
      data = { locale: "en", themeMode: "light", navigationDisplayMode: "iconsOnly" };
    else if (path === "/groups/user/tester") data = [{ _id: "g1", name: "One" }];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: false },
      };
    else if (path.endsWith("/chat/members")) data = { members: [] };
    else if (path.endsWith("/chat/conversations"))
      data = {
        conversations: [
          { id: "c1", title: "General", type: "general", unreadCount: 3,
            lastMessage: { senderId: "u2", senderName: "Maria", body: "See you tomorrow", createdAt: "2026-12-02T09:00:00Z" } },
          { id: "c3", title: "Operations", type: "custom",
            lastMessage: { senderId: "u1", body: "Message 39", createdAt: "2026-12-02T09:39:00Z" } },
        ],
      };
    else if (path.endsWith("/messages")) {
      const id = path.includes("/c3/") ? "c3" : "c1";
      if (route.request().method() === "POST") {
        const body = route.request().postDataJSON();
        state.writes.push(body);
        const message = {
          id: `sent${state.writes.length}`, conversationId: id, senderId: "u1",
          senderName: "Tester", body: body.body,
          createdAt: "2026-12-02T10:30:00Z", isDeleted: false,
        };
        if (id === "c3") state.rows.push(message);
        return route.fulfill({ status: 201, json: message });
      }
      if (id === "c1") data = { messages: [], hasMore: false, nextCursor: null };
      else {
        const before = url.searchParams.get("before");
        const all = state.rows;
        const end = before ? all.findIndex((m) => m.id === before) : all.length;
        const start = Math.max(0, end - 30);
        data = {
          messages: all.slice(start, end), // chronological within a page, as Flutter consumes it
          hasMore: start > 0,
          nextCursor: start > 0 ? all[start].id : null,
        };
      }
    }
    return route.fulfill({ json: data });
  });
  await page.goto("./businessChat");
  return state;
}
const open = async (page: Page) => {
  await page.getByRole("button", { name: "Operations", exact: true }).click();
  await expect(page.getByText("Message 39", { exact: true }).last()).toBeVisible();
};
const list = (page: Page) => page.locator(".business-chat-workspace .chat-messages");
const distanceFromBottom = (page: Page) =>
  list(page).evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight);

test("fills the workspace with one message scroller and an anchored composer", async ({ page }, info) => {
  await setup(page);
  // Sidebar shows previews, times and unread counts from existing data.
  const general = page.getByRole("button", { name: "General", exact: true });
  await expect(general).toContainText("Maria: See you tomorrow");
  await expect(general).toContainText("3");
  await expect(page.getByRole("button", { name: "Operations", exact: true })).toContainText("You: Message 39");
  // No standalone title row or capability row above the messaging workspace.
  await expect(page.locator(".business-chat-workspace > .page-heading")).toHaveCount(0);
  await expect(page.locator(".business-chat-capabilities")).toHaveCount(0);
  await open(page);
  expect(await distanceFromBottom(page)).toBeLessThan(4);

  const geometry = await page.evaluate(() => {
    const content = document.querySelector(".workspace-content")!.getBoundingClientRect();
    const chat = document.querySelector(".business-chat-workspace")!.getBoundingClientRect();
    const composer = document.querySelector(".business-chat-composer")!.getBoundingClientRect();
    const header = document.querySelector(".chat-conversation-header")!.getBoundingClientRect();
    const directory = document.querySelector(".chat-directory")!.getBoundingClientRect();
    const messages = document.querySelector(".business-chat-workspace .chat-messages")!;
    const host = document.querySelector(".workspace-content")!;
    const input = document.querySelector(".hexora-chat-composer[data-inline]")!.getBoundingClientRect();
    return {
      fillsHeight: Math.abs(chat.bottom - content.bottom) < 2 && Math.abs(chat.top - content.top) < 2,
      fillsWidth: Math.abs(chat.width - content.width) < 2,
      composerVisible: composer.bottom <= innerHeight + 1,
      headerHeight: header.height,
      directoryWidth: directory.width,
      messagesScroll: messages.scrollHeight > messages.clientHeight,
      hostScrolls: host.scrollHeight > host.clientHeight + 1,
      inputHeight: input.height,
      noOverflow: document.documentElement.scrollWidth <= innerWidth,
    };
  });
  expect(geometry.fillsHeight).toBe(true);
  expect(geometry.fillsWidth).toBe(true);
  expect(geometry.composerVisible).toBe(true);
  expect(geometry.messagesScroll).toBe(true);
  expect(geometry.hostScrolls).toBe(false);
  expect(geometry.noOverflow).toBe(true);
  if (info.project.name === "desktop") {
    expect(geometry.headerHeight).toBeLessThanOrEqual(49);
    expect(geometry.directoryWidth).toBeGreaterThanOrEqual(220);
    expect(geometry.directoryWidth).toBeLessThanOrEqual(260);
    expect(geometry.inputHeight).toBeLessThanOrEqual(48);
  }

  // Grouping: one avatar and name per incoming run, sender kept for assistive tech.
  const incoming = page.locator(".chat-message:not([data-own])");
  const avatars = page.locator(".chat-message:not([data-own]) .business-chat-avatar");
  expect(await avatars.count()).toBeLessThan(await incoming.count());
  expect(await page.locator(".chat-message[data-own] .business-chat-avatar").count()).toBe(0);
  await expect(page.locator(".business-chat-date")).toHaveCount(2);
  // Deleted messages are muted and italic.
  const deleted = page.locator(".chat-message[data-deleted] .chat-deleted");
  await expect(deleted).toHaveText("Message deleted");
  expect(await deleted.evaluate((el) => getComputedStyle(el).fontStyle)).toBe("italic");
  // Outgoing and incoming bubbles differ; long text wraps within ~72%.
  const [inBg, outBg] = await Promise.all([
    page.locator(".chat-message:not([data-own]) .business-chat-bubble").first().evaluate((el) => getComputedStyle(el).backgroundColor),
    page.locator(".chat-message[data-own]:not([data-deleted]) .business-chat-bubble").first().evaluate((el) => getComputedStyle(el).backgroundColor),
  ]);
  expect(inBg).not.toBe(outBg);
  const ratio = await page.locator(".business-chat-bubble", { hasText: "A longer message" }).evaluate(
    (el) => el.getBoundingClientRect().width / el.closest(".chat-messages")!.clientWidth,
  );
  expect(ratio).toBeLessThanOrEqual(info.project.name === "desktop" ? 0.76 : 0.9);
  await page.screenshot({ path: info.outputPath("chat-workspace.png") });
});

test("does not interrupt reading older messages and preserves position when loading history", async ({ page }) => {
  const state = await setup(page);
  await open(page);
  await list(page).evaluate((el) => (el.scrollTop = 0));
  const jump = page.getByRole("button", { name: "Go to latest message" });
  await expect(jump).toBeVisible();

  // Loading older history keeps the first visible message in place.
  const anchor = page.getByText("Message 10", { exact: true });
  const before = (await anchor.boundingBox())!.y;
  await page.getByRole("button", { name: "Load older messages" }).click();
  await expect(page.getByText("Message 0", { exact: true })).toBeAttached();
  expect(Math.abs((await anchor.boundingBox())!.y - before)).toBeLessThan(4);

  // A refresh with a new message does not pull the reader down.
  state.rows.push({ ...state.rows[39], id: "m40", body: "Fresh update", createdAt: "2026-12-02T09:50:00Z" });
  const top = await list(page).evaluate((el) => el.scrollTop);
  await page.getByRole("button", { name: "Refresh messages" }).click();
  await expect(page.getByText("Fresh update", { exact: true })).toBeAttached();
  expect(Math.abs((await list(page).evaluate((el) => el.scrollTop)) - top)).toBeLessThan(4);
  await expect(jump).toBeVisible();
  await jump.click();
  await expect.poll(() => distanceFromBottom(page)).toBeLessThan(4);
  await expect(jump).toHaveCount(0);

  // Sending always reveals the sent message.
  await list(page).evaluate((el) => (el.scrollTop = 0));
  const input = page.getByRole("textbox", { name: "Write a message…" });
  await input.fill("Sent while reading");
  await input.press("Enter");
  await expect(page.getByText("Sent while reading", { exact: true })).toBeVisible();
  await expect.poll(() => distanceFromBottom(page)).toBeLessThan(4);
  expect(state.writes).toEqual([{ body: "Sent while reading" }]);
});

test("composer grows for multiline text, blocks empty sends and keeps Enter to send", async ({ page }) => {
  const state = await setup(page);
  await open(page);
  const input = page.getByRole("textbox", { name: "Write a message…" });
  const send = page.getByRole("button", { name: "Send message" });
  await expect(send).toBeDisabled();
  await input.press("Enter");
  expect(state.writes).toHaveLength(0);
  const single = (await input.boundingBox())!.height;
  await input.fill("Line one");
  await input.press("Shift+Enter");
  await input.pressSequentially("Line two");
  await input.press("Shift+Enter");
  await input.pressSequentially("Line three");
  expect((await input.boundingBox())!.height).toBeGreaterThan(single + 10);
  await expect(input).toHaveAccessibleDescription(/Enter to send/);
  await expect(send).toBeEnabled();
  await input.press("Enter");
  await expect(input).toHaveValue("");
  expect(state.writes).toEqual([{ body: "Line one\nLine two\nLine three" }]);
});

test("sidebar collapses on desktop and capability details live in a popover", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "Desktop sidebar behaviour");
  await setup(page);
  await open(page);
  const about = page.getByRole("button", { name: "About Business Chat" });
  await about.click();
  await expect(page.getByRole("note")).toContainText("Text messaging is available");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("note")).toHaveCount(0);
  await expect(about).toBeFocused();

  const width = async () => (await page.locator(".chat-conversation").boundingBox())!.width;
  const expanded = await width();
  await page.getByRole("button", { name: "Hide conversations" }).click();
  await expect(page.locator(".chat-directory")).toBeHidden();
  expect(await width()).toBeGreaterThan(expanded + 200);
  await expect(page.getByRole("heading", { name: "Business Chat", level: 1 })).toBeAttached();
  await expect(page.getByRole("button", { name: "Show conversations" })).toBeFocused();
  await page.reload();
  await expect(page.locator(".chat-directory")).toBeHidden();
  await page.getByRole("button", { name: "Show conversations" }).click();
  await expect(page.getByRole("button", { name: "Operations", exact: true })).toBeVisible();
});

test("narrow screens show the list and the conversation as separate views", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile", "Phone layout");
  await setup(page);
  await expect(page.locator(".chat-conversation")).toBeHidden();
  await open(page);
  await expect(page.locator(".chat-directory")).toBeHidden();
  const composer = await page.locator(".business-chat-composer").boundingBox();
  expect(composer!.y + composer!.height).toBeLessThanOrEqual(page.viewportSize()!.height + 1);
  await page.screenshot({ path: info.outputPath("chat-mobile.png") });
  await page.getByRole("button", { name: "Conversations", exact: true }).click();
  await expect(page.locator(".chat-directory")).toBeVisible();
  await expect(page.locator(".chat-conversation")).toBeHidden();
  for (const width of [320, 768]) {
    await page.setViewportSize({ width, height: 700 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test("dark theme keeps incoming and outgoing bubbles distinct", async ({ page }, info) => {
  await setup(page);
  await open(page);
  await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
  const colors = await page.evaluate(() => {
    const bg = (sel: string) => getComputedStyle(document.querySelector(sel)!).backgroundColor;
    return {
      incoming: bg(".chat-message:not([data-own]):not([data-deleted]) .business-chat-bubble"),
      outgoing: bg(".chat-message[data-own]:not([data-deleted]) .business-chat-bubble"),
      canvas: bg(".business-chat-workspace .chat-conversation"),
    };
  });
  expect(new Set(Object.values(colors)).size).toBe(3);
  await page.screenshot({ path: info.outputPath("chat-dark.png") });
});

test("toasts stack above the chat composer instead of covering it", async ({ page }) => {
  await setup(page);
  await open(page);
  await page.evaluate(async (path) => {
    const { toast } = await import(/* @vite-ignore */ path);
    toast.error("Persistent problem");
  }, "/hexora-react/src/components/toast/toast.ts");
  const item = page.getByRole("region", { name: "Notifications" }).locator(".toast");
  await expect(item).toBeVisible();
  const [t, c] = await Promise.all([item.boundingBox(), page.locator(".business-chat-composer").boundingBox()]);
  expect(t!.y + t!.height).toBeLessThanOrEqual(c!.y + 1);
});
