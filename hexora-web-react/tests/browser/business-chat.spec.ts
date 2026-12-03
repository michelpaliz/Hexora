import { test, expect, type Page } from "@playwright/test";

async function setup(page: Page, failure = 0) {
  await page.route("https://photos.example/member.png", route => route.fulfill({
    contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0cUAAAAASUVORK5CYII=", "base64"),
  }));
  const writes: unknown[] = [];
  const messages = [
    {
      id: "m1",
      conversationId: "c1",
      senderId: "u2",
      senderName: "Maria",
      body: "Hello team",
      createdAt: "2026-12-01T10:00:00Z",
      isDeleted: false,
    },
  ];
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api", "");
    let data: unknown = {};
    if (path === "/auth/profile") data = { _id: "u1", userName: "tester" };
    else if (path === "/users/me/preferences")
      data = {
        locale: "en",
        themeMode: "light",
        navigationDisplayMode: "iconsOnly",
      };
    else if (path === "/groups/user/tester")
      data = [{ _id: "g1", name: "One" }];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: false },
      };
    else if (path.endsWith("/chat/members")) data = { members: [{id:"u2", photoUrl:"https://photos.example/member.png"}] };
    else if (path.endsWith("/chat/conversations"))
      data = {
        conversations: [
          { id: "c1", title: "General", type: "general" },
          { id: "c2", title: "Team", type: "custom" },
        ],
      };
    else if (path.endsWith("/messages")) {
      const id = path.includes("/c2/") ? "c2" : "c1";
      if (route.request().method() === "POST") {
        const body = route.request().postDataJSON();
        writes.push(body);
        if (failure)
          return route.fulfill({
            status: failure,
            json: { message: "Fixture failure" },
          });
        const message = {
          id: "m2",
          conversationId: id,
          senderId: "u1",
          senderName: "Tester",
          body: body.body,
          createdAt: "2026-12-02T10:00:00Z",
          isDeleted: false,
        };
        messages.push(message);
        return route.fulfill({ status: 201, json: message });
      }
      data = {
        messages: id === "c1" ? messages : [],
        hasMore: false,
        nextCursor: null,
      };
    }
    return route.fulfill({ json: data });
  });
  await page.goto("./businessChat");
  await page.getByRole("button", { name: "General", exact: true }).click();
  return writes;
}
test("business chat sends text and renders human messages", async ({
  page,
}, info) => {
  const writes = await setup(page);
  await expect(page.getByText("Hello team", { exact: true })).toBeVisible();
  await expect(page.locator(".business-chat-avatar img").first()).toHaveJSProperty("naturalWidth", 1);
  await page
    .getByRole("textbox", { name: "Write a message…" })
    .fill("Hello from React");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(
    page.getByText("Hello from React", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Write a message…" }),
  ).toHaveValue("");
  expect(writes).toEqual([{ body: "Hello from React" }]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath("business-chat.png"),
    fullPage: true,
  });
});
test("business chat keeps independent drafts across conversations", async ({
  page,
}, info) => {
  await setup(page);
  await page
    .getByRole("textbox", { name: "Write a message…" })
    .fill("Draft for General");
  if (info.project.name === "mobile")
    await page
      .getByRole("button", { name: "Conversations", exact: true })
      .click();
  await page.getByRole("button", { name: "Team", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Write a message…" }),
  ).toHaveValue("");
  if (info.project.name === "mobile")
    await page
      .getByRole("button", { name: "Conversations", exact: true })
      .click();
  await page.getByRole("button", { name: "General", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Write a message…" }),
  ).toHaveValue("Draft for General");
});
for (const status of [403, 500])
  test(`business chat retains failed text (${status})`, async ({ page }) => {
    const writes = await setup(page, status);
    const input = page.getByRole("textbox", { name: "Write a message…" });
    await input.fill("Keep this text");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(input).toHaveValue("Keep this text");
    if (status === 500)
      await expect(
        page.getByRole("button", { name: "Send message" }),
      ).toBeDisabled();
    else await expect(input).toBeEnabled();
    expect(writes).toHaveLength(1);
  });
