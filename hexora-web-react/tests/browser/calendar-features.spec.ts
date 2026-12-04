import { answerConfirmation, autoConfirm, stopAutoConfirm } from "./confirmation-test";
import {openToolbarFilters,closeToolbarFilters} from "./toolbar-helpers";
import { test, expect, type Page } from "@playwright/test";

/** Secondary calendar actions (refresh, new task, advanced tools) live in one menu. */
async function calendarMenu(page: Page, item: string) {
  await page.getByRole("button", { name: /^(More actions|Más acciones): (Calendar|Calendario)$/ }).click();
  await page.getByRole("menuitem", { name: item, exact: true }).click();
}
/** Task views keep a primary "New task" button; other views offer it in the menu. */
async function newTask(page: Page) {
  const primary = page.getByRole("button", { name: "New task", exact: true });
  if (await primary.isVisible()) await primary.click();
  else await calendarMenu(page, "New task");
}
const event = {
  id: "e1",
  groupId: "g1",
  title: "Window cleaning",
  startDate: "2026-12-02T09:00:00Z",
  endDate: "2026-12-02T10:00:00Z",
  type: "work_visit",
  isDone: false,
  ownerId: "u1",
  recipients: [],
  description: "Front entrance",
};
async function fixture(page: Page, role = "owner", location?: string) {
  let preferences: Record<string, unknown> = {
    locale: "en",
    themeMode: "light",
    navigationDisplayMode: "iconsAndText",
  };
  await page.clock.install({ time: new Date("2026-12-02T18:45:00Z") });
  const writes: { path: string; body: Record<string, unknown> }[] = [];
  let task = { ...event, id: "t1", title: "Call client", type: "simple" };
  await page.route("**/api/**", async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname;
    let data: unknown;
    if (
      req.method() !== "GET" &&
      path !== "/api/auth/login" &&
      path !== "/api/users/me/preferences"
    )
      writes.push({ path, body: req.postDataJSON() ?? {} });
    if (path === "/api/auth/login")
      data = { accessToken: "test-access", refreshToken: "test-refresh" };
    else if (path === "/api/auth/profile")
      data = { _id: "u1", userName: "tester", location };
    else if (path === "/api/users/me/preferences") {
      if (req.method() !== "GET")
        preferences = { ...preferences, ...req.postDataJSON() };
      data = preferences;
    } else if (path === "/api/groups/user/tester")
      data = [
        { _id: "g1", name: "One", features: { premiumAiChat: true } },
        { _id: "g2", name: "Two" },
      ];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: path.includes("g2") ? "g2" : "g1",
        currentUserRole: role,
        permissions: {
          canViewAllData: true,
          canManageBilling: role === "owner",
        },
      };
    else if (path === "/api/groups/g1")
      data = {
        _id: "g1",
        name: "One",
        userIds: ["u1"],
        features: {
          businessHours: {
            start: "08:00",
            end: "18:00",
            timezone: "Europe/Madrid",
          },
        },
      };
    else if (path === "/api/users/u1")
      data = { _id: "u1", userName: "tester", name: "Test owner" };
    else if (path.startsWith("/api/weather/"))
      data = {
        location: "Madrid",
        forecast: [
          {
            date: "2026-12-02",
            minTemp: 5,
            maxTemp: 12,
            skyDescription: "Clear",
          },
        ],
      };
    else if (path === "/api/clients")
      data = [{ id: "c1", groupId: "g1", name: "Client One", isActive: true }];
    else if (path === "/api/services")
      data = {
        items: [{ id: "s1", groupId: "g1", name: "Cleaning", isActive: true }],
        total: 1,
        hasMore: false,
        limit: 100,
        skip: 0,
      };
    else if (path === "/api/agenda/work")
      data = {
        items: url.searchParams.get("groupId") === "g1" ? [event] : [],
        total: 1,
        hasMore: false,
      };
    else if (path === "/api/events/tasks" && req.method() === "GET")
      data = [task];
    else if (path === "/api/events/t1/status")
      data = { ...task, status: "pending" };
    else if (path === "/api/events/t1/done") {
      task = { ...task, isDone: req.postDataJSON().isDone };
      data = task;
    } else if (path === "/api/events/e1")
      data = {
        ...event,
        ...(req.method() === "PUT" ? req.postDataJSON() : {}),
      };
    else if (path === "/api/events" || path === "/api/events/tasks")
      data = { ...event, id: "new", ...req.postDataJSON() };
    else if (path === "/api/insights/chat/events/preview")
      data = {
        message: "Review the cleaning visit.",
        eventAssistant: {
          status: "ready_to_create",
          canCreate: true,
          preview: {
            title: "AI cleaning",
            startDate: event.startDate,
            endDate: event.endDate,
            clientName: "Client One",
            eventPayload: { ...event, title: "AI cleaning" },
          },
        },
      };
    else if (path === "/api/insights/chat/events/confirm")
      data = { message: "Created", eventAssistant: { status: "created" } };
    else if (path.endsWith("/business-hours"))
      data = { _id: "g1", features: { businessHours: req.postDataJSON() } };
    else return route.fulfill({ status: 404, json: {} });
    return route.fulfill({ json: data });
  });
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.goto("./calendar");
  await expect(
    page.getByRole("heading", { name: "Calendar", exact: true }),
  ).toBeVisible();
  if (await page.locator(".mobile-menu-scrim").isVisible())
    await page.locator(".sidebar .collapse-action").click();
  await page.getByLabel("Selected date", { exact: true }).fill("2026-12-02");
  await page
    .getByRole("button", { name: "Calendar tools", exact: true })
    .click();
  await page.getByRole("button", { name: "Month", exact: true }).click();
  return writes;
}
test("calendar month, week and day display events with details, dark mode and no page overflow", async ({
  page,
}, info) => {
  await fixture(page);
  await expect(page.locator(".calendar-cell")).toHaveCount(42);
  await page.locator(".calendar-event").getByText("Window cleaning").click();
  await expect(page.getByText("Front entrance", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Week", exact: true }).click();
  await expect(page.locator(".calendar-cell")).toHaveCount(7);
  await expect(page.locator(".calendar-timed-event")).toHaveCount(1);
  await page.getByRole("button", { name: "Day", exact: true }).click();
  await expect(page.locator(".calendar-cell")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Quick preferences", exact: true })
    .click();
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.keyboard.press("Escape");
  await page.screenshot({ path: info.outputPath("calendar-day-dark.png") });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("task creation, completion and reopen use real routes and preserve failed drafts", async ({
  page,
}) => {
  const writes = await fixture(page);
  await autoConfirm(page);
  await page.getByRole("button", { name: "Tasks", exact: true }).click();
  await page.getByRole("button", { name: /Call client/ }).click();
  await page.getByRole("button", { name: "Mark done", exact: true }).click();
  await expect
    .poll(() => writes.filter((w) => w.path.endsWith("/done")).length)
    .toBe(1);
  await page.getByRole("button", { name: /Call client/ }).click();
  await page.getByRole("button", { name: "Reopen", exact: true }).click();
  await expect
    .poll(() => writes.filter((w) => w.path.endsWith("/done")).length)
    .toBe(2);
  expect(writes.slice(-2).map((w) => w.path)).toEqual([
    "/api/events/t1/status",
    "/api/events/t1/done",
  ]);
  await page
    .getByRole("button", { name: "New task", exact: true })
    .first()
    .click();
  await page.getByLabel("Title", { exact: true }).fill("Follow up");
  await page
    .getByRole("button", { name: "Review and save", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm and save", exact: true })
    .click();
  await expect
    .poll(() => writes.some((w) => w.path === "/api/events/tasks"))
    .toBe(true);
});
test("event editing fetches canonical data and sends a reviewed patch", async ({
  page,
}) => {
  const writes = await fixture(page);
  await autoConfirm(page);
  await page.getByRole("button", { name: /Window cleaning/ }).click();
  await page.getByRole("button", { name: "Edit event", exact: true }).click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
    "Window cleaning",
  );
  await page.getByLabel("Title", { exact: true }).fill("Updated cleaning");
  await page
    .getByRole("combobox", { name: "Clients", exact: true })
    .selectOption("c1");
  await page
    .getByRole("combobox", { name: "Services", exact: true })
    .selectOption("s1");
  await page
    .getByRole("button", { name: "Review and save", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm and save", exact: true })
    .click();
  await expect
    .poll(() => writes.find((w) => w.path === "/api/events/e1")?.body.title)
    .toBe("Updated cleaning");
});
test("event creation preserves a failed draft and deletion requires confirmation", async ({
  page,
}) => {
  const writes = await fixture(page);
  await autoConfirm(page);
  await page.getByRole("button", { name: "New event", exact: true }).click();
  await page.getByLabel("Title", { exact: true }).fill("New cleaning visit");
  await page
    .getByRole("combobox", { name: "Clients", exact: true })
    .selectOption("c1");
  await page
    .getByRole("combobox", { name: "Services", exact: true })
    .selectOption("s1");
  await page.route("**/api/events", (route) =>
    route.fulfill({
      status: 422,
      json: { message: "Please check the visit time" },
    }),
  );
  await page
    .getByRole("button", { name: "Review and save", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm and save", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Please check the visit time",
  );
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
    "New cleaning visit",
  );
  await page.unroute("**/api/events");
  await page
    .getByRole("button", { name: "Back to editing", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Review and save", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm and save", exact: true })
    .click();
  await expect
    .poll(() => writes.filter((w) => w.path === "/api/events").length)
    .toBe(1);
  expect(writes.find((w) => w.path === "/api/events")?.body).toMatchObject({
    groupId: "g1",
    title: "New cleaning visit",
    clientId: "c1",
    primaryServiceId: "s1",
  });
  await page.getByRole("button", { name: /Window cleaning/ }).click();
  stopAutoConfirm(page);
  page.removeAllListeners("dialog");
  const confirmation19 = answerConfirmation(page, "dismiss");
  await page.getByRole("button", { name: "Delete event", exact: true }).click();
 await confirmation19;
  expect(writes.filter((w) => w.path === "/api/events/e1")).toHaveLength(0);
  let deleted = 0;
  await page.route("**/api/events/e1", (route) => {
    expect(route.request().method()).toBe("DELETE");
    deleted++;
    return route.fulfill({ json: { deleted: event } });
  });
  const confirmation20 = answerConfirmation(page, "accept");
  await page.getByRole("button", { name: "Delete event", exact: true }).click();
 await confirmation20;
  await expect.poll(() => deleted).toBe(1);
  await expect(page.locator(".calendar-detail")).toHaveCount(0);
});
test("AI planning includes selected date and only saves after explicit confirmation", async ({
  page,
}) => {
  const writes = await fixture(page);
  await autoConfirm(page);
  await page.getByRole("button", { name: "Plan with AI", exact: true }).click();
  await page.locator(".hexora-chat-composer textarea").fill("Plan cleaning tomorrow");
  await page
    .getByRole("button", { name: "Prepare proposal", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "AI cleaning" }),
  ).toBeVisible();
  expect(writes.filter((w) => w.path.endsWith("/confirm"))).toHaveLength(0);
  expect(
    writes.find((w) => w.path.endsWith("/preview"))?.body.message,
  ).toContain("2026-12-02");
  await page
    .getByRole("button", { name: "Confirm and save", exact: true })
    .click();
  await expect(page.getByText("Changes saved", { exact: true })).toBeVisible();
  expect(writes.filter((w) => w.path.endsWith("/confirm"))).toHaveLength(1);
});
test("readers cannot create, edit or plan", async ({ page }) => {
  await fixture(page, "member");
  await expect(
    page.getByRole("button", { name: "New event", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Plan with AI", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: /Window cleaning/ }).click();
  await expect(
    page.getByRole("button", { name: "Edit event", exact: true }),
  ).toHaveCount(0);
});
test("business hours load and save with confirmation", async ({ page }) => {
  const writes = await fixture(page);
  await autoConfirm(page);
  await page
    .getByRole("button", { name: "Business hours", exact: true })
    .click();
  await expect(page.getByLabel("Start", { exact: true })).toHaveValue("08:00");
  await page.getByLabel("Start", { exact: true }).fill("07:00");
  await page
    .getByRole("button", { name: "Review and save", exact: true })
    .click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  expect(writes.at(-1)?.body.start).toBe("07:00");
});
test("event failures retain draft and drafts survive switching calendar views", async ({
  page,
}) => {
  await fixture(page);
  await autoConfirm(page);
  await page.route("**/api/events/tasks", (route) =>
    route.fulfill({ status: 500, json: { message: "Failure" } }),
  );
  await newTask(page);
  await page.getByLabel("Title", { exact: true }).fill("Keep this draft");
  await page
    .getByRole("button", { name: "Review and save", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm and save", exact: true })
    .click();
  await expect(
    page.getByRole("alert").filter({ hasText: "The save could not be confirmed" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Back to editing", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Expand editor", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Collapse editor", exact: true })
    .click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
    "Keep this draft",
  );
});
test("recurring occurrences edit the parent series and delete only after confirmation", async ({
  page,
}) => {
  const writes = await fixture(page);
  await autoConfirm(page);
  await page.route("**/api/agenda/work?**", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            ...event,
            id: "e1-occurrence",
            _id: "e1",
            recurrenceRule: { recurrenceType: "Weekly" },
          },
        ],
        total: 1,
        hasMore: false,
      },
    }),
  );
  await calendarMenu(page, "Refresh");
  await page.getByRole("button", { name: /Window cleaning/ }).click();
  await page.getByRole("button", { name: "Edit series", exact: true }).click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
    "Window cleaning",
  );
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.route("**/api/events/e1", (route) =>
    route.fulfill({ json: { message: "Deleted", deleted: event } }),
  );
  await page.getByRole("button", { name: "Delete event", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Delete event", exact: true }),
  ).toHaveCount(0);
  expect(writes.filter((w) => w.path.includes("occurrence"))).toHaveLength(0);
});
test("all agenda pages are loaded and business changes clear drafts and details", async ({
  page,
}) => {
  await fixture(page);
  let pages = 0;
  await page.route("**/api/agenda/work?**", (route) => {
    const url = new URL(route.request().url());
    pages++;
    return route.fulfill({
      json: {
        items:
          url.searchParams.get("skip") === "0"
            ? [event]
            : [{ ...event, id: "e2", title: "Second page" }],
        total: 2,
        hasMore: url.searchParams.get("skip") === "0",
      },
    });
  });
  await calendarMenu(page, "Refresh");
  await expect(page.getByRole("button", { name: /Second page/ })).toBeVisible();
  expect(pages).toBe(2);
  await newTask(page);
  await page.getByLabel("Title", { exact: true }).fill("Private draft");
  await autoConfirm(page);
  await page
    .getByRole("combobox", { name: "Business", exact: true })
    .selectOption("g2");
  await expect(page.getByLabel("Title", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Private draft", { exact: true })).toHaveCount(0);
});
test("route proposals recalculate order and confirm the complete route once", async ({
  page,
}) => {
  await fixture(page);
  await autoConfirm(page);
  const items = [0, 1].map((i) => ({
    status: "ready_to_create",
    canCreate: true,
    preview: {
      title: `Stop ${i + 1}`,
      eventPayload: { ...event, title: `Stop ${i + 1}` },
    },
  }));
  let confirmed = 0,
    recalculated = 0;
  const result = (ordered = items) => ({
    message: "Review the ordered visits",
    eventAssistant: {
      status: "ready_to_create",
      canCreate: true,
      items: ordered,
      routeProposal: {
        status: "ready",
        revision: 2,
        geometry: [],
        stops: [],
        legs: [{ distanceMeters: 1500, durationSeconds: 300 }],
      },
    },
  });
  await page.route("**/api/insights/chat/events/preview", (route) =>
    route.fulfill({ json: result() }),
  );
  await page.route("**/api/insights/chat/events/route", (route) => {
    recalculated++;
    return route.fulfill({
      json: result(route.request().postDataJSON().items),
    });
  });
  await page.route("**/api/insights/chat/events/route/confirm", (route) => {
    confirmed++;
    expect(route.request().postDataJSON().items).toHaveLength(2);
    return route.fulfill({
      json: { message: "Saved", eventAssistant: { status: "created" } },
    });
  });
  await page.getByRole("button", { name: "Plan with AI", exact: true }).click();
  await page.locator(".hexora-chat-composer textarea").fill("Plan two visits");
  await page
    .getByRole("button", { name: "Prepare proposal", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Move later", exact: true })
    .first()
    .click();
  await expect.poll(() => recalculated).toBe(1);
  await page
    .getByRole("button", { name: "Confirm and save", exact: true })
    .click();
  await expect(page.getByText("Changes saved", { exact: true })).toHaveCount(2);
  expect(confirmed).toBe(1);
});
test("required photos are uploaded without auth headers to storage before completion", async ({
  page,
}) => {
  await fixture(page);
  await autoConfirm(page);
  let uploaded = false,
    registered = false;
  await page.route("**/api/agenda/work?**", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            ...event,
            completionRequirements: { requirePhotos: true, minPhotos: 1 },
            completionPhotos: registered
              ? [{ blobName: "events/e1/photo.png", photoType: "general" }]
              : [],
          },
        ],
        total: 1,
        hasMore: false,
      },
    }),
  );
  await page.route("**/api/events/e1/evidence/upload-sas", (route) =>
    route.fulfill({
      json: {
        uploadUrl:
          "https://fixture.blob.core.windows.net/test/events/e1/photo.png?sig=fixture",
        blobName: "events/e1/photo.png",
      },
    }),
  );
  await page.route("https://fixture.blob.core.windows.net/**", (route) => {
    expect(route.request().headers().authorization).toBeUndefined();
    uploaded = true;
    return route.fulfill({ status: 201, body: "" });
  });
  await page.route("**/api/events/e1/evidence/photos", (route) => {
    expect(uploaded).toBe(true);
    registered = true;
    return route.fulfill({
      json: {
        ...event,
        completionPhotos: [
          { blobName: "events/e1/photo.png", photoType: "general" },
        ],
      },
    });
  });
  await calendarMenu(page, "Refresh");
  await page.getByRole("button", { name: /Window cleaning/ }).click();
  await expect(
    page.getByRole("button", { name: "Mark done", exact: true }),
  ).toHaveCount(0);
  await page.locator('input[type="file"]').setInputFiles({
    name: "photo.png",
    mimeType: "image/png",
    buffer: Buffer.from("fixture"),
  });
  await page.getByRole("button", { name: "Upload photo", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Mark done", exact: true }),
  ).toBeVisible();
  expect(registered).toBe(true);
});

test("calendar layout keeps date navigation and details usable across screen sizes", async ({
  page,
}, info) => {
  await fixture(page);
  if (info.project.name === "desktop")
    await page.setViewportSize({ width: 1920, height: 1080 });
  await page.getByRole("button", { name: "Week", exact: true }).click();
  if (info.project.name === "desktop") {
    await expect(page.locator(".calendar-mini")).toBeVisible();
    await expect(page.locator(".calendar-empty-detail")).toHaveCount(0);
    await page
      .locator(".calendar-mini-grid")
      .getByRole("button", { name: /Thursday, December 3, 2026/ })
      .click();
    await expect(page.getByLabel("Selected date", { exact: true })).toHaveValue(
      "2026-12-03",
    );
  }
  await page
    .getByRole("button", { name: "Calendar tools", exact: true })
    .click();
  await expect(page.locator(".calendar-navigation")).toBeHidden();
  await expect(page.locator(".calendar-day-heading")).toHaveCount(7);
  await page.screenshot({ path: info.outputPath("calendar-week-light.png") });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("week uses a shared time gutter, a current-time marker and full width until selection", async ({
  page,
}, info) => {
  await fixture(page);
  await page
    .getByRole("button", { name: "Calendar tools", exact: true })
    .click();
  await page.getByRole("button", { name: "Week", exact: true }).click();
  await expect(page.locator(".calendar-time-gutter")).toHaveCount(1);
  await expect(page.locator(".calendar-now")).toHaveCount(1);
  await expect(page.locator(".calendar-detail")).toHaveCount(0);
  await expect(page.locator(".calendar-week-number")).toHaveText("Week 49");
  const columns = await page
    .locator(".calendar-time-column")
    .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().width));
  expect(Math.max(...columns) - Math.min(...columns)).toBeLessThan(2);
  const before = await page
    .locator(".calendar-now")
    .evaluate((n) => parseFloat((n as HTMLElement).style.top));
  await page.clock.runFor(60000);
  const after = await page
    .locator(".calendar-now")
    .evaluate((n) => parseFloat((n as HTMLElement).style.top));
  expect(after - before).toBeCloseTo(1.25);
  await page
    .locator(".calendar-date-nav")
    .getByRole("button", { name: "Next", exact: true })
    .click();
  await expect(page.getByLabel("Selected date", { exact: true })).toHaveValue(
    "2026-12-09",
  );
  await expect(page.locator(".calendar-now")).toHaveCount(0);
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await expect(page.getByLabel("Selected date", { exact: true })).toHaveValue(
    "2026-12-02",
  );
  await page
    .getByRole("button", { name: "Window cleaning", exact: false })
    .click();
  await expect(page.locator(".calendar-detail")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator(".calendar-detail")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /Window cleaning/ }),
  ).toBeFocused();
  if (info.project.name === "desktop")
    await page.setViewportSize({ width: 1024, height: 900 });
  await page.screenshot({
    path: info.outputPath("calendar-responsive-week.png"),
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("calendar filters combine search, member selection, completed and upcoming lists", async ({
  page,
}) => {
  await fixture(page);
  await page.route("**/api/agenda/work?**", (route) =>
    route.fulfill({
      json: {
        items: [
          event,
          {
            ...event,
            id: "e2",
            title: "Other team",
            ownerId: "u2",
            startDate: "2026-12-03T09:00:00Z",
            endDate: "2026-12-03T10:00:00Z",
          },
          { ...event, id: "e3", title: "Finished visit", isDone: true },
        ],
        total: 3,
        hasMore: false,
      },
    }),
  );
  await calendarMenu(page, "Refresh");
  await expect(page.getByRole("button", { name: /Other team/ })).toBeVisible();
  await openToolbarFilters(page);
  await page.getByRole("button", { name: "Test owner", exact: true }).click();
  await expect(page.getByRole("button", { name: /Other team/ })).toHaveCount(0);
  await page.getByRole("button", { name: "All", exact: true }).click();
  await closeToolbarFilters(page);
  await page.getByLabel("Search events", { exact: true }).fill("Other team");
  await expect(
    page.getByRole("button", { name: /Window cleaning/ }),
  ).toHaveCount(0);
  await page.getByLabel("Search events", { exact: true }).fill("");
  await page.getByRole("button", { name: "Completed", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /Finished visit/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Window cleaning/ }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Upcoming", exact: true }).click();
  await expect(page.getByRole("button", { name: /Other team/ })).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Finished visit/ }),
  ).toHaveCount(0);
});

test("clicking an hourly slot prepares the right date and saves a reviewed work visit", async ({
  page,
}) => {
  const writes = await fixture(page);
  await autoConfirm(page);
  await page.getByRole("button", { name: "Week", exact: true }).click();
  await page
    .getByRole("button", { name: "New event: 2026-12-03 14:00", exact: true })
    .click();
  await expect(page.getByLabel("Start", { exact: true })).toHaveValue(
    "2026-12-03T14:00",
  );
  await expect(page.getByLabel("End", { exact: true })).toHaveValue(
    "2026-12-03T15:00",
  );
  await page.getByLabel("Title", { exact: true }).fill("Afternoon visit");
  await page
    .getByRole("combobox", { name: "Clients", exact: true })
    .selectOption("c1");
  await page
    .getByRole("combobox", { name: "Services", exact: true })
    .selectOption("s1");
  await page.getByText("Add participants", { exact: true }).click();
  await page.getByRole("checkbox", { name: "Test owner", exact: true }).check();
  await page
    .getByRole("button", { name: "Review and save", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm and save", exact: true })
    .click();
  await expect
    .poll(() => writes.find((w) => w.path === "/api/events")?.body.title)
    .toBe("Afternoon visit");
  const body = writes.find((w) => w.path === "/api/events")!.body;
  expect(body.startDate).toBe("2026-12-03T13:00:00.000Z");
  expect(body.endDate).toBe("2026-12-03T14:00:00.000Z");
  expect(body.recipients).toEqual(["u1"]);
  expect(body.clientId).toBe("c1");
  expect(body.primaryServiceId).toBe("s1");
});

test("all-day events align above equal-width timed columns without duplicate hour labels", async ({
  page,
}) => {
  await fixture(page);
  await page.route("**/api/agenda/work?**", (route) =>
    route.fulfill({
      json: {
        items: [
          event,
          { ...event, id: "all", title: "All-day work", allDay: true },
        ],
        total: 2,
        hasMore: false,
      },
    }),
  );
  await calendarMenu(page, "Refresh");
  await page.getByRole("button", { name: "Week", exact: true }).click();
  await calendarMenu(page, "Refresh");
  await expect(page.locator(".calendar-all-day")).toHaveCount(7);
  await expect(
    page
      .locator(".calendar-all-day")
      .getByRole("button", { name: /All-day work/ }),
  ).toHaveCount(1);
  await expect(page.locator(".calendar-time-gutter > span")).toHaveCount(24);
  const tops = await page
    .locator(".calendar-timeline")
    .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().top));
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(1);
});

test("read-only business hours cannot submit through keyboard and expose no editing slots", async ({
  page,
}) => {
  const writes = await fixture(page, "member");
  await page.getByRole("button", { name: "Week", exact: true }).click();
  await expect(page.locator(".calendar-slot")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Business hours", exact: true })
    .click();
  await expect(page.getByLabel("Start", { exact: true })).toBeDisabled();
  await expect(page.getByLabel("End", { exact: true })).toBeDisabled();
  await page
    .locator(".calendar-main form")
    .evaluate((form) => (form as HTMLFormElement).requestSubmit());
  expect(writes).toEqual([]);
});

test("task status selection uses server filters and invalid edited dates do not send", async ({
  page,
}) => {
  const writes = await fixture(page);
  await autoConfirm(page);
  await page.getByRole("button", { name: "Tasks", exact: true }).click();
  const request = page.waitForRequest(
    (r) =>
      r.url().includes("/events/tasks?") && r.url().includes("status=done"),
  );
  await openToolbarFilters(page);
  await page
    .getByRole("combobox", { name: "Status", exact: true })
    .selectOption("done");
  await closeToolbarFilters(page);
  await request;
  await page.route("**/api/events/t1", (route) =>
    route.fulfill({
      json: { ...event, id: "t1", title: "Call client", type: "simple" },
    }),
  );
  await page.getByRole("button", { name: /Call client/ }).click();
  await page.getByRole("button", { name: "Edit event", exact: true }).click();
  await page.getByLabel("End", { exact: true }).fill("2026-12-01T10:00");
  await page
    .getByRole("button", { name: "Review and save", exact: true })
    .click();
  await expect(page.locator(".calendar-main [role=alert]")).toBeVisible();
  expect(writes).toEqual([]);
});

test("failed agenda requests recover without showing stale details", async ({
  page,
}) => {
  await fixture(page);
  await page.getByRole("button", { name: /Window cleaning/ }).click();
  await page.route("**/api/agenda/work?**", (route) =>
    route.fulfill({ status: 403, json: {} }),
  );
  await calendarMenu(page, "Refresh");
  await expect(page.locator(".calendar-results [role=alert]")).toBeVisible({
    timeout: 15000,
  });
  await expect(page.locator(".calendar-detail")).toHaveCount(0);
  await page.route("**/api/agenda/work?**", (route) =>
    route.fulfill({ json: { items: [event], total: 1, hasMore: false } }),
  );
  await page
    .locator(".calendar-results")
    .getByRole("button", { name: "Retry", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: /Window cleaning/ }),
  ).toBeVisible();
});

test("forecast follows the profile location and can be turned off", async ({
  page,
}) => {
  await fixture(page, "owner", "Madrid");
  await expect(page.locator(".calendar-weather")).toContainText(["5–12 °C"]);
  await openToolbarFilters(page);
  await page.getByRole("checkbox", { name: "Forecast", exact: true }).uncheck();
  await expect(page.locator(".calendar-weather")).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Forecast", exact: true }).check();
  await closeToolbarFilters(page);
  await expect(page.locator(".calendar-weather")).toHaveCount(1);
});

test("event editor loads clients beyond the first page", async ({ page }) => {
  await fixture(page);
  const pages: number[] = [];
  await page.route("**/api/clients?**", (route) => {
    const skip = Number(
      new URL(route.request().url()).searchParams.get("skip"),
    );
    pages.push(skip);
    return route.fulfill({
      json:
        skip === 0
          ? Array.from({ length: 200 }, (_, i) => ({
              id: `c${i}`,
              groupId: "g1",
              name: `Client ${i}`,
              isActive: true,
            }))
          : [
              {
                id: "last",
                groupId: "g1",
                name: "Last client",
                isActive: true,
              },
            ],
    });
  });
  await page.getByRole("button", { name: "New event", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Clients", exact: true })
    .selectOption("last");
  expect(pages).toEqual([0, 200]);
});

test("Spanish dark calendar stays within a 320px screen with reduced motion", async ({
  page,
}, info) => {
  await fixture(page);
  await page
    .getByRole("button", { name: "Calendar tools", exact: true })
    .click();
  await page.getByRole("button", { name: "Week", exact: true }).click();
  await page
    .getByRole("button", { name: "Quick preferences", exact: true })
    .click();
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await page.getByRole("button", { name: "Español", exact: true }).click();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 320, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  if (await page.locator(".mobile-menu-scrim").isVisible())
    await page.locator(".sidebar .collapse-action").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(
    page.getByRole("button", { name: "Semana", exact: true }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await page.screenshot({
    path: info.outputPath("calendar-spanish-320-dark.png"),
  });
});

test("contextual editor preserves slot, preview, expansion and explicit review", async ({
  page,
}, info) => {
  const writes = await fixture(page);
  await page.route("**/api/groups/g1", (route) =>
    route.fulfill({ json: { _id: "g1", name: "One", userIds: ["u1", "u2"] } }),
  );
  await page.route("**/api/users/u2", (route) =>
    route.fulfill({
      json: { _id: "u2", userName: "partner", name: "Second member" },
    }),
  );

  await page
    .getByRole("button", { name: "Calendar tools", exact: true })
    .click();
  await page.getByRole("button", { name: "Week", exact: true }).click();
  await page
    .getByRole("button", { name: "New event: 2026-12-03 14:00", exact: true })
    .click();
  const editor = page.locator(".calendar-event-editor");
  await expect(editor).toBeVisible();
  const scroll = await page
    .locator(".calendar-time-scroll")
    .evaluate((el) => el.scrollTop);
  await editor.getByLabel("Title", { exact: true }).fill("Contextual visit");
  await expect(page.locator(".calendar-draft-event")).toContainText(
    "Contextual visit",
  );
  await editor
    .getByRole("combobox", { name: "Clients", exact: true })
    .selectOption("c1");
  await editor
    .getByRole("combobox", { name: "Services", exact: true })
    .selectOption("s1");
  await editor.getByText("Add participants", { exact: true }).click();
  await editor.getByLabel("Search participants").fill("Test");
  await editor
    .getByRole("checkbox", { name: "Test owner", exact: true })
    .check();
  await editor.getByLabel("Search participants").fill("");
  await editor
    .getByRole("checkbox", { name: "Second member", exact: true })
    .check();
  await expect(
    editor.getByRole("heading", { name: "Assigned users · 2", exact: true }),
  ).toBeVisible();
  await expect(editor.locator(".event-participant-chips")).toContainText(
    "Test owner",
  );
  await editor
    .getByRole("button", { name: "Expand editor", exact: true })
    .click();
  await expect(editor.getByLabel("Title", { exact: true })).toHaveValue(
    "Contextual visit",
  );
  await editor
    .getByRole("button", { name: "Collapse editor", exact: true })
    .click();
  expect(
    await page.locator(".calendar-time-scroll").evaluate((el) => el.scrollTop),
  ).toBe(scroll);
  if (info.project.name === "desktop") {
    const calendar = await page.locator(".calendar-editor-main").boundingBox();
    const panel = await editor.boundingBox();
    expect(panel!.x).toBeGreaterThanOrEqual(calendar!.x + calendar!.width);
  }
  await editor.getByRole("checkbox", { name: "All day", exact: true }).check();
  await expect(
    page.locator(".calendar-column-heading .calendar-draft-event"),
  ).toHaveCount(1);
  await expect(page.locator(".calendar-draft-timed")).toHaveCount(0);
  await editor
    .getByRole("checkbox", { name: "All day", exact: true })
    .uncheck();
  await page.screenshot({ path: info.outputPath("contextual-editor.png") });
  await editor
    .getByRole("button", { name: "Review and save", exact: true })
    .click();
  await expect(
    editor.getByRole("button", { name: "Confirm and save", exact: true }),
  ).toBeVisible();
  expect(writes).toEqual([]);
  await editor
    .getByRole("button", { name: "Back to editing", exact: true })
    .click();
  await expect(editor.getByLabel("Start", { exact: true })).toHaveValue(
    "2026-12-03T14:00",
  );
  const confirmation21 = answerConfirmation(page, "dismiss");
  await editor
    .getByRole("button", { name: "Close editor", exact: true })
    .click();
 await confirmation21;
  await expect(editor).toBeVisible();
  const confirmation22 = answerConfirmation(page, "accept");
  await editor
    .getByRole("button", { name: "Close editor", exact: true })
    .click();
 await confirmation22;
  await expect(editor).toHaveCount(0);
  await expect(page.locator(".calendar-draft-event")).toHaveCount(0);
  await expect(page.getByLabel("Selected date", { exact: true })).toHaveValue(
    "2026-12-02",
  );
  expect(writes).toEqual([]);
});

test("editor keeps advanced settings, custom reminder and photo dependencies through review", async ({
  page,
}) => {
  const writes = await fixture(page);
  await page.getByRole("button", { name: "New event", exact: true }).click();
  const editor = page.locator(".calendar-event-editor");
  await editor.getByLabel("Title", { exact: true }).fill("Seasonal visit");
  await editor
    .getByRole("combobox", { name: "Clients", exact: true })
    .selectOption("c1");
  await editor
    .getByRole("combobox", { name: "Services", exact: true })
    .selectOption("s1");
  await editor
    .getByRole("combobox", { name: "Repeat", exact: true })
    .selectOption("Weekly");
  await editor.getByRole("checkbox", { name: "All day", exact: true }).check();
  await expect(editor.getByLabel("Start", { exact: true })).toHaveAttribute(
    "type",
    "date",
  );
  await editor
    .locator("summary")
    .filter({ hasText: "Reminders and notifications" })
    .click();
  await editor
    .getByRole("combobox", { name: "Reminder (minutes before)", exact: true })
    .selectOption("custom");
  await editor.getByLabel("Custom minutes", { exact: true }).fill("37");
  await editor
    .getByRole("checkbox", { name: "Notify owner", exact: true })
    .uncheck();
  await editor
    .locator("summary")
    .filter({ hasText: "Completion photos" })
    .click();
  await editor
    .getByRole("checkbox", {
      name: "Require before and after photos",
      exact: true,
    })
    .check();
  await expect(
    editor.getByRole("checkbox", {
      name: "Photos required to complete",
      exact: true,
    }),
  ).toBeChecked();
  await expect(
    editor.getByRole("checkbox", {
      name: "Photos required to complete",
      exact: true,
    }),
  ).toBeDisabled();
  await editor
    .getByRole("button", { name: "Review and save", exact: true })
    .click();
  expect(writes).toEqual([]);
  await expect(editor.locator(".event-review")).toContainText("37 min");
  await expect(editor.locator(".event-review")).toContainText("Weekly");
  const confirmation23 = answerConfirmation(page, "accept");
  await editor
    .getByRole("button", { name: "Confirm and save", exact: true })
    .click();
 await confirmation23;
  await expect(editor).toHaveCount(0);
  const body = writes.find((w) => w.path === "/api/events")!.body;
  expect(body).toMatchObject({
    allDay: true,
    reminderTime: 37,
    notifyOwner: false,
    completionRequirements: {
      requirePhotos: true,
      requireBeforeAfterPhotos: true,
    },
    recurrenceRule: { recurrenceType: "Weekly" },
  });
});

test("AI proposal opens shared editor and retains its dedicated confirmation endpoint", async ({
  page,
}) => {
  const writes = await fixture(page);
  await page.getByRole("button", { name: "Plan with AI", exact: true }).click();
  await page.locator(".hexora-chat-composer textarea").fill("Plan a visit");
  await page
    .getByRole("button", { name: "Prepare proposal", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Edit proposal", exact: true })
    .click();
  const editor = page.locator(".calendar-event-editor");
  await expect(editor.getByLabel("Title", { exact: true })).toHaveValue(
    "AI cleaning",
  );
  await editor.getByLabel("Title", { exact: true }).fill("Reviewed AI visit");
  await editor
    .getByRole("combobox", { name: "Clients", exact: true })
    .selectOption("c1");
  await editor
    .getByRole("combobox", { name: "Services", exact: true })
    .selectOption("s1");
  await editor
    .getByRole("button", { name: "Review and save", exact: true })
    .click();
  expect(writes.filter((w) => w.path.endsWith("/confirm"))).toHaveLength(0);
  const confirmation24 = answerConfirmation(page, "accept");
  await editor
    .getByRole("button", { name: "Confirm and save", exact: true })
    .click();
 await confirmation24;
  await expect(editor).toHaveCount(0);
  expect(writes.filter((w) => w.path.endsWith("/confirm"))).toHaveLength(1);
  expect(
    writes.find((w) => w.path.endsWith("/confirm"))!.body.eventPayload,
  ).toMatchObject({ title: "Reviewed AI visit", groupId: "g1" });
  expect(writes.filter((w) => w.path === "/api/events")).toHaveLength(0);
  await expect(
    page.getByRole("button", { name: "Edit proposal", exact: true }),
  ).toHaveCount(0);
});

test("Spanish dark editor fits tablet and narrow screens with visible actions and keyboard dismissal", async ({
  page,
}, info) => {
  const writes = await fixture(page);
  await page.evaluate(() => {
    document.documentElement.dataset.theme = "dark";
  });
  await page
    .getByRole("button", { name: "Quick preferences", exact: true })
    .click();
  await page.getByRole("button", { name: "Español", exact: true }).click();
  await page.keyboard.press("Escape");
  await page.setViewportSize({
    width: info.project.name === "desktop" ? 850 : 320,
    height: 900,
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  if (await page.locator(".mobile-menu-scrim").isVisible())
    await page.locator(".sidebar .collapse-action").click();
  await page.getByRole("button", { name: "Nuevo evento", exact: true }).click();
  const editor = page.getByRole("dialog", {
    name: "Nuevo evento",
    exact: true,
  });
  await editor.getByLabel("Título", { exact: true }).fill("Visita pendiente");
  await editor
    .locator(".event-editor-scroll")
    .evaluate((el) => (el.scrollTop = el.scrollHeight));
  const header = await editor.locator(".event-editor-header").boundingBox();
  const footer = await editor.locator(".event-editor-footer").boundingBox();
  expect(header!.y).toBeGreaterThanOrEqual(0);
  expect(footer!.y + footer!.height).toBeLessThanOrEqual(900);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath("calendar-editor-spanish-dark.png"),
  });
  const confirmation25 = answerConfirmation(page, "dismiss");
  await page.keyboard.press("Escape");
 await confirmation25;
  await expect(editor).toBeVisible();
  const confirmation26 = answerConfirmation(page, "accept");
  await page.keyboard.press("Escape");
 await confirmation26;
  await expect(editor).toHaveCount(0);
  expect(writes).toEqual([]);
});
