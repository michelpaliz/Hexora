import { autoConfirm } from './confirmation-test';
import {openToolbarFilters,closeToolbarFilters} from "./toolbar-helpers";
import { test, expect, type Page } from "@playwright/test";
async function fixture(page: Page, denied = false) {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    let data: unknown;
    if (url.pathname === "/api/auth/login")
      data = { accessToken: "fixture-access", refreshToken: "fixture-refresh" };
    else if (url.pathname === "/api/auth/profile")
      data = { _id: "user1", userName: "test", name: "Test" };
    else if (url.pathname === "/api/users/me/preferences")
      data = {
        locale: "en",
        themeMode: "light",
        navigationDisplayMode: "automatic",
      };
    else if (url.pathname === "/api/groups/user/test")
      data = [
        { _id: "business1", name: "One" },
        { _id: "business2", name: "Two" },
      ];
    else if (url.pathname.endsWith("/permissions"))
      data = {
        groupId: url.pathname.split("/")[3],
        currentUserRole: denied ? "member" : "owner",
        permissions: { canViewAllData: !denied, canManageBilling: !denied },
      };
    else if (url.pathname.endsWith("/quick-notes")) {
      const groupId = url.pathname.split("/")[3];
      data = {
        notes: Array.from({ length: 60 }, (_, i) => ({
          id: `${groupId}-${i}`,
          groupId,
          title: `Note ${i}`,
          details: `${groupId} detail ${i}\nSecond line`,
          status: i % 2 ? "done" : "todo",
          client: { id: "client1", name: "Client" },
          assignees: [{ id: "user1", name: "Alex" }],
          dueDate: null,
        })),
        columnLimits: { todo: null, in_progress: null, done: null },
      };
    } else {
      await route.fulfill({
        status: 404,
        json: { message: "Unexpected endpoint" },
      });
      return;
    }
    await route.fulfill({ json: data });
  });
  await page.goto("./");
  await page.getByLabel("Email", { exact: true }).fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.locator(".welcome-business-open").first().click();
  await expect(page.locator(".business-home")).toBeVisible();
}
test("notes are available to members with filters, details, pagination and isolated business tabs", async ({
  page,
}) => {
  await fixture(page, true);
  await page.goto("./quickNotes");
  await expect(page.locator(".notes-column")).toHaveCount(3);
  await expect(
    page.getByText("No notes in progress.", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Note 0", exact: true }).click();
  await expect(
    page.getByRole("complementary", { name: "View details" }),
  ).toContainText("business1 detail 0");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Note 50", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Search notes, clients or assignees…").fill("Note 59");
  await expect(
    page.getByRole("button", { name: "Note 59", exact: true }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page.getByRole("tab", { name: "Notes", exact: true }).click();
  await expect(
    page.getByLabel("Search notes, clients or assignees…"),
  ).toHaveValue("Note 59");
  await openToolbarFilters(page);
  await page.getByLabel("Status", { exact: true }).selectOption("todo");
  await closeToolbarFilters(page);
  await expect(page.getByText("No notes match these filters.")).toBeVisible();
  await page.getByLabel("Business", { exact: true }).selectOption("business2");
  await page.goto("./quickNotes");
  await page.getByRole("button", { name: "Note 0", exact: true }).click();
  await expect(
    page.getByRole("complementary", { name: "View details" }),
  ).toContainText("business2 detail 0");
  await expect(
    page.getByLabel("Search notes, clients or assignees…"),
  ).toHaveValue("");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Notes", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("notes respect backend denial and recover with localized dark empty state", async ({
  page,
}) => {
  await fixture(page);
  let fail = true;
  await page.route("**/quick-notes", async (route) => {
    if (fail)
      await route.fulfill({ status: 403, json: { message: "Forbidden" } });
    else
      await route.fulfill({
        json: {
          notes: [],
          columnLimits: { todo: null, in_progress: null, done: null },
        },
      });
  });
  await page.goto("./quickNotes");
  await expect(
    page.getByText(
      "You do not have permission to view data for this business.",
    ),
  ).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.getByText("No notes match these filters.")).toBeVisible();
  await page.route("**/api/users/me/preferences", (route) =>
    route.fulfill({
      json: {
        locale: "es",
        themeMode: "dark",
        navigationDisplayMode: "automatic",
      },
    }),
  );
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Notas", exact: true }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
test("notes wait for business permissions before requesting data", async ({
  page,
}) => {
  await fixture(page);
  await page.route("**/permissions", (route) =>
    route.fulfill({ status: 403, json: { message: "Forbidden" } }),
  );
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/quick-notes")) requests.push(r.url());
  });
  await page.goto("./quickNotes");
  await expect(page.getByText("Unable to load data.")).toBeVisible();
  expect(requests).toEqual([]);
});

test("native note creation, status reasons, column limits and deletion", async ({
  page,
}) => {
  await fixture(page);
  let notes: Record<string, unknown>[] = [];
  let limits = { todo: null as number | null, in_progress: null, done: null };
  const writes: { method: string; body: Record<string, unknown> }[] = [];
  await page.route("**/quick-notes**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() !== "GET") {
      const body = request.postDataJSON();
      writes.push({ method: request.method(), body });
      if (path.endsWith("/board")) {
        limits = body.columnLimits;
        return route.fulfill({ json: { columnLimits: limits } });
      }
      if (request.method() === "DELETE") {
        notes = [];
        return route.fulfill({ status: 204 });
      }
      const note = {
        id: "new1",
        groupId: "business1",
        ...body,
        assignees: [],
        changeHistory: body.reason ? [{ reason: body.reason }] : [],
      };
      notes = [note];
      return route.fulfill({ json: { note } });
    }
    return route.fulfill({ json: { notes, columnLimits: limits } });
  });
  await autoConfirm(page);
  await page.goto("./quickNotes");
  await page.getByRole("button", { name: "New note", exact: true }).click();
  const modal = page.getByRole("dialog");
  await modal.getByLabel("Title", { exact: true }).fill("Call the client");
  await modal
    .getByLabel("Details", { exact: true })
    .fill("Check the pool\nArrange a visit");
  await expect(modal).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `/tmp/hexora-note-editor-${test.info().project.name}.png`,
  });
  await modal.getByRole("button", { name: "Save", exact: true }).click();
  await expect(modal).toHaveCount(0);
  await page
    .getByRole("button", { name: "Call the client", exact: true })
    .click();
  await page.getByRole("button", { name: "Edit note / status" }).click();
  await modal.getByLabel("Status", { exact: true }).selectOption("done");
  await modal.getByRole("button", { name: "Save", exact: true }).click();
  await expect(modal.getByRole("alert")).toContainText("Add a reason");
  expect(writes).toHaveLength(1);
  await modal.getByLabel("Reason", { exact: true }).fill("Client notified");
  await modal.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator(".notes-column").last()).toContainText(
    "Client notified",
  );
  await page.locator(".compact-toolbar-actions").getByRole("button",{name:/More actions/}).click();
  await page
    .getByRole("menuitem", { name: "Column limits", exact: true })
    .click();
  await modal.getByLabel("To do", { exact: true }).fill("2");
  await modal.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator(".notes-column").first()).toContainText("0 / 2");
  await page
    .getByRole("button", { name: "Call the client", exact: true })
    .click();
  await page.getByRole("button", { name: "Delete note", exact: true }).click();
  await modal.getByLabel("Reason", { exact: true }).fill("No longer needed");
  await modal.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Call the client", exact: true }),
  ).toHaveCount(0);
  expect(writes.map((w) => w.method)).toEqual([
    "POST",
    "PATCH",
    "PATCH",
    "DELETE",
  ]);
  expect(writes[1].body).toMatchObject({
    status: "done",
    reason: "Client notified",
    details: "Check the pool\nArrange a visit",
  });
  expect(writes[3].body).toEqual({ reason: "No longer needed" });
});

test("note failures retain drafts and prevent uncertain duplicate creation", async ({
  page,
}) => {
  await fixture(page);
  let writes = 0;
  await page.route("**/quick-notes", async (route) => {
    if (route.request().method() === "POST") {
      writes++;
      return route.fulfill({ status: 503, json: { message: "Unavailable" } });
    }
    return route.fulfill({
      json: {
        notes: [],
        columnLimits: { todo: null, in_progress: null, done: null },
      },
    });
  });
  await autoConfirm(page);
  await page.goto("./quickNotes");
  await page.getByRole("button", { name: "New note", exact: true }).click();
  const modal = page.getByRole("dialog");
  await modal.getByLabel("Title", { exact: true }).fill("Keep this draft");
  await modal.getByRole("button", { name: "Save", exact: true }).click();
  await expect(modal.getByRole("alert")).toContainText(
    "could not be confirmed",
  );
  await expect(modal.getByLabel("Title", { exact: true })).toHaveValue(
    "Keep this draft",
  );
  await expect(
    modal.getByRole("button", { name: "Save", exact: true }),
  ).toBeDisabled();
  expect(writes).toBe(1);
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "New note", exact: true }),
  ).toBeFocused();
});
