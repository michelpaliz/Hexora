import { test, expect, type Page } from "@playwright/test";

async function fixture(page: Page, allowed = true) {
  await page.addInitScript(
    () =>
      sessionStorage.getItem("hexora.react.business.user1") ||
      sessionStorage.setItem("hexora.react.business.user1", "g1"),
  );
  await page.addInitScript(() =>
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({
        accessToken: "fixture",
        refreshToken: "fixture-refresh",
      }),
    ),
  );
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    let data: unknown;
    if (url.pathname === "/api/auth/profile")
      data = { _id: "user1", userName: "test" };
    else if (url.pathname === "/api/users/me/preferences")
      data = {
        locale: "en",
        themeMode: "light",
        navigationDisplayMode: "iconsOnly",
      };
    else if (url.pathname === "/api/groups/user/test")
      data = [1, 2].map((i) => ({
        _id: `g${i}`,
        name: `Business ${i}`,
        features: { premiumEmail: true },
      }));
    else if (url.pathname.endsWith("/permissions"))
      data = {
        groupId: url.pathname.split("/")[3],
        currentUserRole: allowed ? "owner" : "supervisor",
        permissions: { canViewAllData: true, canManageBilling: allowed },
      };
    else if (url.pathname === "/api/mail/threads") {
      const group = url.searchParams.get("groupId");
      const cursor = url.searchParams.get("cursor");
      const folder = url.searchParams.get("folder");
      const q = url.searchParams.get("q");
      const item = {
        threadKey: `${group}-${cursor || "first"}`,
        latestMessageId: "m1",
        participants: ["sender@example.com"],
        messageCount: 1,
        unreadCount: 1,
        latestDate: "2026-12-02T10:00:00Z",
        subject: `${group} ${folder} ${q || cursor || "Welcome"}`,
        from_address: "sender@example.com",
        unread: true,
        date: "2026-12-02T10:00:00Z",
      };
      data = { results: [item], nextCursor: q || cursor ? null : "second" };
    } else if (url.pathname.startsWith("/api/mail/threads/"))
      data = {
        threadKey: url.pathname.split("/").at(-1),
        messages: [
          {
            id: "m1",
            subject: "g1 INBOX Welcome",
            from_address: "sender@example.com",
            text_body: "A private business message",
            html_body: '<img src="https://tracker.invalid/pixel">',
          },
        ],
      };
    else {
      await route.fulfill({
        status: 404,
        json: { error: "Unexpected fixture request" },
      });
      return;
    }
    await route.fulfill({ json: data });
  });
}

test("mail browse, detail, cursor search, retention and tenant isolation", async ({
  page,
}) => {
  await fixture(page);
  await page.goto("./emails");
  await page.getByRole("button", { name: /g1 INBOX Welcome/ }).click();
  await expect(page.getByText("A private business message")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "g1 INBOX Welcome" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close details" }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /g1 INBOX second/ }),
  ).toBeVisible();
  await page.getByLabel("Search emails…").fill("invoice");
  await expect(
    page.getByRole("button", { name: /g1 INBOX invoice/ }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page.getByRole("tab", { name: "Emails", exact: true }).click();
  await expect(page.getByLabel("Search emails…")).toHaveValue("invoice");
  await page.getByLabel("Business", { exact: true }).selectOption("g2");
  await expect(page.getByLabel("Business", { exact: true })).toHaveValue("g2");
  await page.goto("./emails");
  await expect(
    page.getByRole("button", { name: /g2 INBOX Welcome/ }),
  ).toBeVisible();
  await expect(page.getByLabel("Search emails…")).toHaveValue("");
  if (!await page.getByRole("combobox", { name: "Folder", exact: true }).isVisible()) await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Folder", exact: true })
    .selectOption("Sent");
  await expect(
    page.getByRole("button", { name: /g2 Sent Welcome/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("mail denies supervisor direct links before requesting messages", async ({
  page,
}) => {
  await fixture(page, false);
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/mail")) requests.push(r.url());
  });
  await page.goto("./emails");
  await expect(
    page.getByText(
      "Email requires administrator access and the business Premium email feature.",
    ),
  ).toBeVisible();
  expect(requests).toEqual([]);
});

test("reader keeps encoded images readable and formatted content isolated", async ({
  page,
}) => {
  await fixture(page);
  await page.route("**/api/mail/threads/g1-first?**", (route) =>
    route.fulfill({
      json: {
        threadKey: "g1-first",
        messages: [
          {
            id: "m1",
            subject: "Documents ready for review",
            from_address: '"VerifiCAE" <support@example.com>',
            to_address: "office@example.com",
            text_body:
              "Logo [data:image/png;base64,aGVsbG8=]\nYour documents are ready.\nPlease review them before Friday.",
            html_body: "<p>Your formatted documents are ready.</p>",
            date: "2026-12-02T10:00:00Z",
          },
        ],
      },
    }),
  );
  await page.goto("./emails");
  await page.getByRole("button", { name: /g1 INBOX Welcome/ }).click();
  await expect(page.locator(".mail-body")).toContainText("[Embedded image]");
  await expect(page.locator(".mail-body")).not.toContainText("base64");
  await page.getByText("Message details", { exact: true }).click();
  await expect(
    page.getByText("office@example.com", { exact: false }),
  ).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("reader.png") });
  await page
    .getByRole("button", { name: "View formatted email", exact: true })
    .click();
  await expect(page.locator(".mail-body")).toHaveCount(0);
  await expect(
    page
      .frameLocator("iframe")
      .getByText("Your formatted documents are ready."),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "View plain text", exact: true })
    .click();
  await expect(page.locator(".mail-body")).toContainText(
    "Please review them before Friday.",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
