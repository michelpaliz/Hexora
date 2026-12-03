import { test, expect } from "@playwright/test";
test("notifications are scoped, grouped, explicitly marked read and paginated", async ({
  page,
}) => {
  const methods: string[] = [];
  let read = false;
  let failRead = true;
  const updates: unknown[] = [];
  const metadata = {
    groupId: "business1",
    clientName: "Fercamar",
    seriesId: "s1",
    seriesName: "Monthly maintenance",
    invoiceId: "i1",
    status: "draft",
    amount: 4524.7,
    currency: "EUR",
    issueDate: "2026-12-01T10:00:00Z",
    senderName: "Michael",
  };
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    let data: unknown;
    if (url.pathname === "/api/auth/login")
      data = { accessToken: "test-access", refreshToken: "test-refresh" };
    else if (url.pathname === "/api/auth/profile")
      data = { _id: "user1", userName: "test", name: "Test" };
    else if (url.pathname === "/api/users/me/preferences")
      data = {
        locale: "en",
        themeMode: "light",
        navigationDisplayMode: "iconsAndText",
      };
    else if (url.pathname === "/api/groups/user/test")
      data = [
        { _id: "business1", name: "One" },
        { _id: "business2", name: "Two" },
      ];
    else if (url.pathname.endsWith("/permissions"))
      data = {
        groupId: url.pathname.split("/")[3],
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: true },
      };
    else if (
      url.pathname === "/api/notifications/business1-0" &&
      route.request().method() === "PATCH"
    ) {
      updates.push(route.request().postDataJSON());
      if (failRead) {
        failRead = false;
        return route.fulfill({ status: 403, json: { message: "Denied" } });
      }
      read = route.request().postDataJSON().isRead;
      data = {
        _id: "business1-0",
        recipientId: "user1",
        groupId: "business1",
        fallbackTitle: "business1 Notice 0",
        fallbackMessage: "Message 0",
        isRead: read,
        args: metadata,
        priority: 1,
        timestamp: "2026-12-01T10:00:00Z",
      };
    } else if (url.pathname.startsWith("/api/notifications/group/")) {
      methods.push(route.request().method());
      const groupId = url.pathname.split("/").pop();
      const skip = Number(url.searchParams.get("skip"));
      data = Array.from({ length: 51 }, (_, i) => ({
        _id: `${groupId}-${i}`,
        recipientId: "user1",
        groupId,
        fallbackTitle: `${groupId} Notice ${i}`,
        fallbackMessage: `Message ${i}`,
        args: groupId === "business1" && i === 0 ? metadata : undefined,
        isRead: i === 0 ? read : i % 2 === 1,
        priority: i === 50 ? 2 : 1,
        timestamp: "2026-12-01T10:00:00Z",
      })).slice(skip, skip + 50);
    } else
      return route.fulfill({
        status: 404,
        json: { message: "Unexpected endpoint" },
      });
    await route.fulfill({ json: data });
  });
  await page.goto("./");
  await page.getByLabel("Email", { exact: true }).fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.locator(".welcome-business-open").first().click();
  await page
    .getByRole("button", { name: "Notifications", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "business1 Notice 0", exact: true })
    .click();
  await expect(page.locator(".notification-message")).toHaveText("Message 0");
  expect(updates).toHaveLength(0);
  await expect(page.locator(".notification-row").first()).toHaveAttribute(
    "data-unread",
    "true",
  );
  await expect(page.locator(".notification-excerpt").first()).toContainText(
    "Fercamar",
  );
  await expect(page.locator(".notification-metadata").first()).toContainText(
    "Fercamar",
  );
  await expect(
    page.getByRole("button", { name: "View recurrence", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "View draft", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: `/tmp/hexora-notification-detail-${test.info().project.name}.png`,
  });
  await page.getByRole("button", { name: "Mark as read", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("could not be confirmed");
  await expect(page.locator(".notification-message")).toHaveText("Message 0");
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Mark as read", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Mark as read", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Mark as unread", exact: true }),
  ).toBeVisible();
  expect(updates).toEqual([{ isRead: true }, { isRead: true }]);
  await page
    .getByRole("button", { name: "Close details", exact: true })
    .click();
  await page.getByRole("button", { name: "Load more", exact: true }).click();
  if (!await page.getByLabel("Status", { exact: true }).isVisible()) await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.getByLabel("Status", { exact: true }).selectOption("important");
  await expect(
    page.getByRole("button", { name: "business1 Notice 50", exact: true }),
  ).toBeVisible();
  const filterDialog = page.getByRole("dialog", { name: "Filters", exact: true });
  if (await filterDialog.isVisible()) await filterDialog.getByRole("button", { name: "Close", exact: true }).first().click();
  await page.getByLabel("Search loaded notifications…").fill("missing");
  await expect(
    page.getByText("No loaded notifications match these filters."),
  ).toBeVisible();
  await page.getByLabel("Business", { exact: true }).selectOption("business2");
  await expect(
    page.getByRole("button", { name: "business2 Notice 0", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".notification-message")).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Notifications", exact: true }),
  ).toBeVisible();
  expect(methods.every((method) => method === "GET")).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const collapse = page
      .getByRole("complementary")
      .getByRole("button", { name: "Collapse menu", exact: true });
    if (await collapse.isVisible()) await collapse.click();
    await page.screenshot({ path: `/tmp/hexora-notifications-${width}.png` });
    await expect.poll(async () =>
      await page
        .locator(".notification-center")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
  }
});
