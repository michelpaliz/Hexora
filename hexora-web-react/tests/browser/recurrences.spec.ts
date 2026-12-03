import { answerConfirmation } from './confirmation-test';
import {closeToolbarFilters} from "./toolbar-helpers";
import { test, expect, type Page } from "@playwright/test";
test("recurrence header menus combine with existing list filters", async ({
  page,
}) => {
  await fixture(page);
  await expect(page.locator(".compact-page-toolbar .search input")).toBeVisible();
  // Card density follows viewport width, not the device/pointer name.
  const row = page.locator(".series-list-table tbody tr").first();
  await expect(row.locator("td").first()).toHaveCSS(
    "padding-top",
    page.viewportSize()!.width <= 700 ? "6px" : "5px",
  );
  expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page
    .getByRole("button", { name: "Filter and sort: Client", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Deselect all", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Apply", exact: true })
    .click();
  await expect(page.locator(".series-list-table tbody tr")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Clear column filters", exact: true })
    .click();
  await expect(page.locator(".series-list-table tbody tr")).toHaveCount(1);
});
test("existing recurrence opens the rule editor and retains changes across history tabs", async ({
  page,
}, info) => {
  const { writes } = await fixture(page);
  await page.getByRole("button", { name: /Open recurrence: Brisas/ }).click();
  await page
    .getByRole("button", { name: "Edit recurrence", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Rule schedule", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("No pending changes", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Review and save rule", exact: true }),
  ).toBeDisabled();
  await page.getByLabel("Interval", { exact: true }).fill("2");
  await page.getByLabel("Excluded date", { exact: true }).fill("2027-01-21");
  await page.getByRole("button", { name: "Add date", exact: true }).click();
  await page.getByLabel("Excluded date", { exact: true }).fill("2027-01-21");
  await page.getByRole("button", { name: "Add date", exact: true }).click();
  await expect(
    page.getByRole("button", {
      name: "Remove exception 2027-01-21",
      exact: true,
    }),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Fixed day", exact: true }).click();
  await page.getByLabel("Invoice day (1–31)", { exact: true }).fill("15");
  await page.screenshot({ path: info.outputPath("recurrence-rule-edit.png") });
  await page.getByRole("button", { name: "Generated", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Generated invoices", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Activity", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Activity", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Rule", exact: true }).click();
  await expect(page.getByLabel("Interval", { exact: true })).toHaveValue("2");
  await expect(
    page.getByLabel("Invoice day (1–31)", { exact: true }),
  ).toHaveValue("15");
  await page
    .getByRole("button", { name: "Remove exception 2027-01-21", exact: true })
    .click();
  await expect(page.getByText("No exceptions.", { exact: true })).toBeVisible();
  expect(writes).toHaveLength(0);
});

async function fixture(page: Page, canWrite = true) {
  const clients = [
    { id: "c1", groupId: "g", name: "Brisas", isActive: true },
    { id: "c2", groupId: "g", name: "Belman", isActive: true },
    { id: "c3", groupId: "g", name: "Archived client", isActive: false },
  ];
  let series: Record<string, unknown>[] = [
    {
      id: "r1",
      groupId: "g",
      clientId: "c1",
      name: "Garden maintenance",
      frequency: "monthly",
      interval: 1,
      startDate: "2026-12-01T00:00:00.000Z",
      nextRunAt: "2026-12-21T08:00:00.000Z",
      timezone: "Europe/Madrid",
      timeOfDay: "09:00",
      status: "active",
      currency: "EUR",
      lines: [
        { description: "Garden", quantity: 1, unitPrice: 100, taxRate: 21 },
      ],
      totals: { subtotal: 100, taxTotal: 21, total: 121 },
      updatedAt: "2026-12-01T00:00:00.000Z",
    },
    {
      id: "r2",
      groupId: "g",
      clientId: "c2",
      name: "Palm treatment",
      frequency: "bimensual",
      interval: 1,
      startDate: "2026-12-01",
      nextRunAt: "2026-12-20T08:00:00Z",
      timezone: "Europe/Madrid",
      timeOfDay: "09:00",
      status: "paused",
      currency: "EUR",
      lines: [{ description: "Palm", quantity: 1, unitPrice: 50, taxRate: 21 }],
      totals: { total: 60.5 },
    },
    {
      id: "r3",
      groupId: "g",
      clientId: "c3",
      name: "Archived garden",
      frequency: "monthly",
      status: "active",
      startDate: "2026-12-01",
      lines: [],
      totals: { total: 0 },
    },
  ];
  const writes: {
    method: string;
    path: string;
    body: Record<string, unknown>;
  }[] = [];
  const flags = {
    failSave: false,
    failPreview: false,
    conflict: false,
    foreign: false,
  };
  await page.route("**/api/**", async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname,
      method = req.method();
    let data: unknown;
    if (path === "/api/auth/login")
      data = { accessToken: "fixture", refreshToken: "fixture" };
    else if (path === "/api/auth/profile")
      data = { id: "u", userName: "tester" };
    else if (path === "/api/users/me/preferences")
      data = {
        locale: "en",
        themeMode: "light",
        navigationLayout: "split",
        navigationDisplayMode: "iconsOnly",
      };
    else if (path === "/api/groups/user/tester")
      data = [{ id: "g", name: "One" }];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: "g",
        currentUserRole: canWrite ? "owner" : "member",
        permissions: { canViewAllData: true, canManageBilling: canWrite },
      };
    else if (path === "/api/clients")
      data = clients.filter((c) =>
        c.name
          .toLowerCase()
          .includes((url.searchParams.get("q") || "").toLowerCase()),
      );
    else if (path.startsWith("/api/clients/"))
      data = clients.find((c) => c.id === path.split("/").at(-1));
    else if (path === "/api/recurring-invoices/preview") {
      if (flags.failPreview)
        return route.fulfill({
          status: 500,
          json: { error: "Preview failed" },
        });
      data = {
        schedule: [
          {
            executionAt: "2026-12-21T08:00:00Z",
            issueDate: "2026-12-21T08:00:00Z",
          },
        ],
        subtotal: 100,
        taxTotal: 21,
        total: 121,
        currency: "EUR",
      };
    } else if (path === "/api/recurring-invoices" && method === "GET")
      data = {
        series: flags.foreign ? [{ ...series[0], groupId: "other" }] : series,
      };
    else if (path.endsWith("/activity"))
      data = {
        items: [
          {
            id: "a",
            type: "created",
            at: "2026-12-01",
            user: { name: "Owner" },
          },
        ],
        limited: false,
      };
    else if (path.endsWith("/invoices") && path.includes("recurring-invoices"))
      data = {
        count: 1,
        invoices: [
          {
            id: "inv",
            groupId: "g",
            clientId: "c1",
            status: "issued",
            invoiceNumber: "INV-1",
            currency: "EUR",
            total: 121,
            issueDate: "2026-12-01",
          },
        ],
      };
    else if (path.startsWith("/api/recurring-invoices") && method !== "GET") {
      const body = req.postData() ? req.postDataJSON() : {};
      writes.push({ method, path, body });
      if (flags.failSave)
        return route.fulfill({
          status: 500,
          json: { error: "Uncertain save" },
        });
      const id = path.split("/")[3];
      if (method === "POST" && !id) {
        data = { ...body, id: "created", groupId: "g", totals: { total: 121 } };
        series.push(data as Record<string, unknown>);
      } else if (path.endsWith("/cancel")) {
        series = series.map((s) =>
          s.id === id ? { ...s, status: "canceled" } : s,
        );
        data = { ok: true };
      } else if (path.endsWith("/run")) data = { generated: 1, created: 1 };
      else {
        series = series.map((s) => (s.id === id ? { ...s, ...body } : s));
        data = series.find((s) => s.id === id);
      }
    } else if (path.startsWith("/api/recurring-invoices/")) {
      data = series.find((s) => s.id === path.split("/").at(-1));
      if (flags.conflict) data = { ...(data as object), interval: 3 };
    } else return route.fulfill({ status: 404, json: {} });
    await route.fulfill({ json: data });
  });
  await page.goto("./");
  await page.getByLabel("Email", { exact: true }).fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("button", { name: "One", exact: true }).click();
  await page.goto("./recurringInvoices");
  await expect(
    page.getByRole("searchbox", { name: "Search clients or descriptions" }),
  ).toBeVisible();
  return { writes, flags };
}
async function fillNew(page: Page) {
  await page
    .getByRole("button", { name: "Create recurrence", exact: true })
    .click();
  await page.getByRole("button", { name: "Brisas", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Description", { exact: true }).fill("New maintenance");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Description 1", { exact: true }).fill("Garden");
  await page.getByLabel("Unit price 1", { exact: true }).fill("100");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Start date", { exact: true }).fill("2026-12-21");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
}
test("recurrence table filters client, status and frequency and shows real details", async ({
  page,
}) => {
  await fixture(page);
  await expect(
    page.getByRole("button", { name: /Open recurrence: Brisas/ }),
  ).toBeVisible();
  await expect(page.locator(".recurrence-count")).toHaveText("1/3");
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Status", exact: true })
    .selectOption("all");
  await expect(page.locator(".recurrence-count")).toHaveText("2/3");
  await page
    .getByRole("combobox", { name: "Frequency", exact: true })
    .selectOption("bimensual");
  await expect(page.locator(".recurrence-count")).toHaveText("1/3");
  await page
    .getByRole("button", { name: "Clear filters", exact: true })
    .click();
  await closeToolbarFilters(page);
  await page.getByRole("searchbox").fill("brisas");
  await expect(page.locator(".recurrence-count")).toHaveText("1/3");
  await page.getByRole("button", { name: /Open recurrence: Brisas/ }).click();
  await expect(
    page.getByRole("dialog", { name: "Recurrence details", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Garden maintenance" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Template", exact: true }).click();
  await expect(
    page
      .locator(".recurrence-detail")
      .getByRole("cell", { name: "Garden", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Generated invoices", exact: true })
    .click();
  await expect(page.getByRole("button", { name: /INV-1/ })).toBeVisible();
  await page.getByRole("button", { name: "Activity", exact: true }).click();
  await expect(page.locator(".recurrence-detail")).toContainText("Owner");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `/tmp/hexora-recurrences-${test.info().project.name}.png`,
  });
});
test("create requires a current server preview, confirms and saves once", async ({
  page,
}) => {
  const { writes } = await fixture(page);
  await fillNew(page);
  await expect(
    page.getByRole("button", { name: "Confirm and save" }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Review schedule and amounts" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Server preview" }),
  ).toBeVisible();
  if (await page.getByRole("heading", { name: "Server preview" }).isVisible())
    await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByLabel("Interval", { exact: true }).fill("2");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Confirm and save" }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Review schedule and amounts" })
    .click();
  const feedbackDecision1 = answerConfirmation(page, 'accept');
  await page.getByRole("button", { name: "Confirm and save" }).click();
  await feedbackDecision1;
  await expect(
    page.getByRole("heading", { name: "New maintenance" }),
  ).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(writes[0].body).toMatchObject({
    groupId: "g",
    clientId: "c1",
    interval: 2,
    timezone: "Europe/Madrid",
    startDate: "2026-12-21",
    status: "active",
  });
  expect(writes[0].body).not.toHaveProperty("totals");
});
test("preview and uncertain-save errors retain the form and block duplicate writes", async ({
  page,
}) => {
  const { writes, flags } = await fixture(page);
  await fillNew(page);
  flags.failPreview = true;
  await page
    .getByRole("button", { name: "Review schedule and amounts" })
    .click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Confirm and save" }),
  ).toBeDisabled();
  flags.failPreview = false;
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  flags.failSave = true;
  const feedbackDecision2 = answerConfirmation(page, 'accept');
  await page.getByRole("button", { name: "Confirm and save" }).click();
  await feedbackDecision2;
  await expect(page.getByRole("alert")).toContainText("Uncertain result");
  await expect(page.locator(".recurrence-client-chip")).toContainText("Brisas");
  await expect(
    page.getByRole("button", { name: "Confirm and save" }),
  ).toBeDisabled();
  expect(writes).toHaveLength(1);
});
test("editing checks conflicts and status changes require confirmation", async ({
  page,
}) => {
  const { writes, flags } = await fixture(page);
  await page.getByRole("button", { name: /Open recurrence: Brisas/ }).click();
  const feedbackDecision3 = answerConfirmation(page, 'dismiss');
  await page
    .getByRole("dialog", { name: "Recurrence details", exact: true })
    .getByRole("button", {
      name: "More actions: Garden maintenance",
      exact: true,
    })
    .click();
  await page.getByRole("menuitem", { name: "Pause", exact: true }).click();
  await feedbackDecision3;
  expect(writes).toHaveLength(0);
  const feedbackDecision4 = answerConfirmation(page, 'accept');
  await page
    .getByRole("dialog", { name: "Recurrence details", exact: true })
    .getByRole("button", {
      name: "More actions: Garden maintenance",
      exact: true,
    })
    .click();
  await page.getByRole("menuitem", { name: "Pause", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Recurrence details", exact: true })
    .getByRole("button", {
      name: "More actions: Garden maintenance",
      exact: true,
    })
    .click();
  await feedbackDecision4;
  await expect(
    page.getByRole("menuitem", { name: "Resume", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  expect(writes[0].body).toEqual({ status: "paused" });
  await page
    .getByRole("button", { name: "Edit recurrence", exact: true })
    .click();
  await expect(page.getByLabel("Start date", { exact: true })).toBeDisabled();
  if (await page.getByRole("heading", { name: "Server preview" }).isVisible())
    await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByLabel("Interval", { exact: true }).fill("2");
  await page
    .getByRole("button", { name: "Review and save rule", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Review schedule and amounts" })
    .click();
  flags.conflict = true;
  const feedbackDecision5 = answerConfirmation(page, 'accept');
  await page.getByRole("button", { name: "Confirm and save" }).click();
  await feedbackDecision5;
  await expect(page.locator(".recurrence-message")).toContainText(
    "Could not save",
  );
  expect(writes).toHaveLength(1);
});
test("read-only users cannot create or change series; foreign data fails closed", async ({
  page,
}) => {
  const { writes, flags } = await fixture(page, false);
  await expect(
    page.getByRole("button", { name: "Create recurrence", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: /Open recurrence: Brisas/ }).click();
  for (const name of [
    "Edit recurrence",
    "Pause",
    "Cancel series",
    "Generate next invoice",
  ])
    await expect(page.getByRole("button", { name, exact: true })).toHaveCount(
      0,
    );
  expect(writes).toHaveLength(0);
  await page.getByRole("button", { name: "Close", exact: true }).click();
  flags.foreign = true;
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Open recurrence:/ }),
  ).toHaveCount(0);
});

test("draft survives tab changes and Spanish dark mode remains usable", async ({
  page,
}) => {
  await fixture(page);
  await fillNew(page);
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page.getByRole("tab", { name: /^Recurring invoices/ }).click();
  await expect(page.locator(".recurrence-client-chip")).toContainText("Brisas");
  await page.locator("#bottom-preferences").click();
  await page
    .locator(".quick-popover")
    .getByRole("button", { name: "Dark", exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page
    .locator(".quick-popover")
    .getByRole("button", { name: "Español", exact: true })
    .click();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("heading", { name: "Crear recurrencia", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `/tmp/hexora-recurrences-editor-dark-${test.info().project.name}.png`,
  });
});
test("save edits, generate only the chosen series, and cancel with confirmation", async ({
  page,
}) => {
  const { writes } = await fixture(page);
  await page.getByRole("button", { name: /Open recurrence: Brisas/ }).click();
  await page
    .getByRole("button", { name: "Edit recurrence", exact: true })
    .click();
  if (await page.getByRole("heading", { name: "Server preview" }).isVisible())
    await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByLabel("Interval", { exact: true }).fill("2");
  await page
    .getByRole("button", { name: "Review and save rule", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Review schedule and amounts" })
    .click();
  const feedbackDecision6 = answerConfirmation(page, 'accept');
  await page.getByRole("button", { name: "Confirm and save" }).click();
  await feedbackDecision6;
  await expect(
    page.getByRole("dialog", { name: "Recurrence details", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Garden maintenance" }),
  ).toBeVisible();
  expect(writes[0].body.interval).toBe(2);
  expect(writes[0].body).not.toHaveProperty("lines");
  const feedbackDecision7 = answerConfirmation(page, 'accept');
  await page
    .getByRole("button", { name: "Generate next invoice", exact: true })
    .click();
  await feedbackDecision7;
  await expect(page.getByRole("button", { name: /INV-1/ })).toBeVisible();
  expect(writes[1].path).toBe("/api/recurring-invoices/r1/run");
  const feedbackDecision8 = answerConfirmation(page, 'accept');
  await page
    .getByRole("dialog", { name: "Recurrence details", exact: true })
    .getByRole("button", {
      name: "More actions: Garden maintenance",
      exact: true,
    })
    .click();
  await page
    .getByRole("menuitem", { name: "Remove recurrence", exact: true })
    .click();
  await feedbackDecision8;
  await expect(page.locator(".recurrence-detail")).toContainText("Canceled");
  expect(writes[2].path).toBe("/api/recurring-invoices/r1/cancel");
});

test("recurrence selection opens a dismissible dialog and the wizard preserves step values", async ({
  page,
}) => {
  const { writes } = await fixture(page);
  const opener = page.getByRole("button", { name: /Open recurrence: Brisas/ });
  await opener.click();
  const dialog = page.getByRole("dialog", {
    name: "Recurrence details",
    exact: true,
  });
  await expect(dialog).toBeVisible();
  await page.screenshot({
    path: test.info().outputPath("recurrence-dialog.png"),
  });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
  await page
    .getByRole("button", { name: "Create recurrence", exact: true })
    .click();
  const next = page.getByRole("button", { name: "Continue", exact: true });
  await expect(next).toBeDisabled();
  await page
    .getByRole("switch", { name: "Hide inactive clients", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: /Archived client/ }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Brisas", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Brisas", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".recurrence-client-chip")).toContainText("Brisas");
  await page.screenshot({
    path: test.info().outputPath("recurrence-client-step.png"),
  });
  await next.click();
  await expect(next).toBeDisabled();
  await page.getByLabel("Description", { exact: true }).fill("Retained name");
  await next.click();
  await expect(page.getByLabel("Description 1", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page.getByRole("tab", { name: /^Recurring invoices/ }).click();
  await expect(page.getByLabel("Description 1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue(
    "Retained name",
  );
  const feedbackDecision9 = answerConfirmation(page, 'dismiss');
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await feedbackDecision9;
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue(
    "Retained name",
  );
  expect(writes).toHaveLength(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("row actions edit the latest series and remove only future occurrences", async ({
  page,
}) => {
  const { writes } = await fixture(page);
  await page
    .getByRole("button", {
      name: "More actions: Garden maintenance",
      exact: true,
    })
    .click();
  const edit = page.getByRole("menuitem", {
    name: "Edit recurrence: Garden maintenance",
    exact: true,
  });
  const remove = page.getByRole("menuitem", {
    name: "Remove recurrence: Garden maintenance",
    exact: true,
  });
  await expect(edit).toBeVisible();
  await expect(remove).toBeVisible();
  await edit.click();
  await expect(
    page.getByRole("heading", { name: "Edit recurrence", exact: true }),
  ).toBeAttached();
  await page.getByRole("button", { name: "Template", exact: true }).click();
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue(
    "Garden maintenance",
  );
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  const feedbackDecision10 = answerConfirmation(page, 'dismiss', "Issued invoices and history will be preserved");
  await page
    .getByRole("button", {
      name: "More actions: Garden maintenance",
      exact: true,
    })
    .click();
  await remove.click();
  await feedbackDecision10;
  expect(writes).toHaveLength(0);
  const feedbackDecision11 = answerConfirmation(page, 'accept');
  await page
    .getByRole("button", {
      name: "More actions: Garden maintenance",
      exact: true,
    })
    .click();
  await remove.click();
  await feedbackDecision11;
  await expect(page.locator(".series-list-table tbody tr")).toHaveCount(0);
  expect(writes).toHaveLength(1);
  expect(writes[0].method).toBe("POST");
  expect(writes[0].path).toBe("/api/recurring-invoices/r1/cancel");
  await expect(
    page.getByText(/history remains available under Canceled/),
  ).toBeVisible();
});
test("failed row removal retains the series and prevents an automatic retry", async ({
  page,
}) => {
  const { writes, flags } = await fixture(page);
  flags.failSave = true;
  await page
    .getByRole("button", {
      name: "More actions: Garden maintenance",
      exact: true,
    })
    .click();
  const feedbackDecision12 = answerConfirmation(page, 'accept');
  await page
    .getByRole("menuitem", {
      name: "Remove recurrence: Garden maintenance",
      exact: true,
    })
    .click();
  await feedbackDecision12;
  await expect(page.getByText(/Uncertain result/)).toBeVisible();
  await page
    .getByRole("button", {
      name: "More actions: Garden maintenance",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("menuitem", {
      name: "Remove recurrence: Garden maintenance",
      exact: true,
    }),
  ).toBeDisabled();
  await expect(page.locator(".series-list-table tbody tr")).toHaveCount(1);
  expect(writes).toHaveLength(1);
});
test("read-only list hides edit and remove actions", async ({ page }) => {
  const { writes } = await fixture(page, false);
  await expect(
    page.getByRole("button", { name: /^Edit recurrence:/ }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /^Remove recurrence:/ }),
  ).toHaveCount(0);
  expect(writes).toHaveLength(0);
});

test("row editing loads current values and stale removal makes no write", async ({
  page,
}) => {
  const { writes, flags } = await fixture(page);
  flags.conflict = true;
  await page
    .getByRole("button", {
      name: "More actions: Garden maintenance",
      exact: true,
    })
    .click();
  await page
    .getByRole("menuitem", {
      name: "Edit recurrence: Garden maintenance",
      exact: true,
    })
    .click();
  await expect(page.getByLabel("Interval", { exact: true })).toHaveValue("3");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page
    .getByRole("button", {
      name: "More actions: Garden maintenance",
      exact: true,
    })
    .click();
  const feedbackDecision13 = answerConfirmation(page, 'accept');
  await page
    .getByRole("menuitem", {
      name: "Remove recurrence: Garden maintenance",
      exact: true,
    })
    .click();
  await feedbackDecision13;
  await expect(page.getByText(/Could not save. Check the data/)).toBeVisible();
  expect(writes).toHaveLength(0);
  await page
    .getByRole("button", {
      name: "More actions: Garden maintenance",
      exact: true,
    })
    .click();
  await page.screenshot({
    path: test.info().outputPath("recurrence-actions.png"),
  });
});

test("shared density keeps rows compact, multiline content visible and menus accessible", async ({
  page,
  isMobile,
}) => {
  await fixture(page);
  const table = page.locator(".series-list-table");
  const row = table.locator("tbody tr").first();
  await expect(row).toBeVisible();
  if (!isMobile) {
    expect((await row.boundingBox())!.height).toBe(44);
    expect((await table.locator("thead tr").boundingBox())!.height).toBe(36);
    expect(
      (await page.locator(".pagination").first().boundingBox())!.height,
    ).toBeLessThanOrEqual(40);
    expect(
      (await row.locator(".recurrence-status").boundingBox())!.height,
    ).toBe(22);
    await expect(row.locator("[data-numeric]")).toHaveCSS(
      "text-align",
      "right",
    );
    await table.evaluate((el) => el.setAttribute("data-density", "compact"));
    expect((await row.boundingBox())!.height).toBeLessThanOrEqual(41);
    await row
      .locator("td")
      .nth(1)
      .evaluate((el) => {
        el.setAttribute("data-multiline", "");
        el.innerHTML = "First line<br>Second line<br>Third line<br>Fourth line";
      });
    expect((await row.boundingBox())!.height).toBeGreaterThan(70);
  }
  const trigger = page.getByRole("button", {
    name: "More actions: Garden maintenance",
    exact: true,
  });
  if (isMobile)
    expect((await trigger.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await trigger.focus();
  await page.keyboard.press("ArrowDown");
  await expect(
    page.getByRole("menuitem", {
      name: "Edit recurrence: Garden maintenance",
      exact: true,
    }),
  ).toBeFocused();
  await page.keyboard.press("End");
  const remove = page.getByRole("menuitem", {
    name: "Remove recurrence: Garden maintenance",
    exact: true,
  });
  await expect(remove).toBeFocused();
  expect(await remove.evaluate((el) => getComputedStyle(el).color)).not.toBe(
    await remove.evaluate((el) => getComputedStyle(el.parentElement!).color),
  );
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(page.getByRole("menu")).toHaveCount(0);
});

test("recurrence client directory accepts a complete list larger than 200 without paging it", async ({
  page,
}) => {
  await fixture(page);
  const requests: string[] = [];
  await page.route("**/api/clients?**", (route) => {
    requests.push(route.request().url());
    return route.fulfill({
      json: Array.from({ length: 250 }, (_, i) => ({
        id: `c${i + 1}`,
        groupId: "g",
        name: `Directory client ${i + 1}`,
        isActive: true,
      })),
    });
  });
  await page.reload();
  await expect(
    page.getByText("Directory client 1", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByText("Client names and statuses could not be loaded.", {
      exact: true,
    }),
  ).toHaveCount(0);
  expect(requests).toHaveLength(1);
  expect(new URL(requests[0]).searchParams.has("skip")).toBe(false);
  expect(new URL(requests[0]).searchParams.has("limit")).toBe(false);
});
test("recurrence load failures distinguish server errors from invalid payloads", async ({
  page,
}) => {
  await fixture(page);
  await page.route("**/api/recurring-invoices?**", (route) =>
    route.fulfill({ status: 503, json: { message: "Unavailable" } }),
  );
  await page.reload();
  await expect(
    page.getByText("The request failed (HTTP 503).", { exact: true }),
  ).toBeVisible({ timeout: 15000 });
  await page.route("**/api/recurring-invoices?**", (route) =>
    route.fulfill({
      json: [
        {
          id: "r",
          groupId: "g",
          clientId: "c1",
          name: "Example",
          status: "active",
          frequency: "unknown",
        },
      ],
    }),
  );
  await page
    .getByRole("alert")
    .getByRole("button", { name: "Retry", exact: true })
    .click();
  await expect(
    page.getByText(
      "The server returned an unsupported data format (frequency).",
      { exact: true },
    ),
  ).toBeVisible();
});

test("recurrence details remain compact, responsive and keyboard accessible", async ({
  page,
}, info) => {
  const { writes } = await fixture(page);
  await page.getByRole("button", { name: /Open recurrence: Brisas/ }).click();
  const dialog = page.getByRole("dialog", {
    name: "Recurrence details",
    exact: true,
  });
  await expect(
    dialog.getByRole("heading", { name: "Garden maintenance", exact: true }),
  ).toBeVisible();
  await expect(dialog.locator(".recurrence-detail-subtitle")).toContainText(
    "Brisas",
  );
  await expect(dialog.locator(".recurrence-detail-summary")).toContainText(
    "121",
  );
  await expect(dialog.getByText("Every month", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Next issue", { exact: true })).toHaveCount(1);
  await expect(
    dialog.getByText("Europe/Madrid", { exact: true }),
  ).toBeVisible();
  const more = dialog.getByRole("button", {
    name: "More actions: Garden maintenance",
    exact: true,
  });
  await more.focus();
  await page.keyboard.press("ArrowDown");
  await expect(
    dialog.getByRole("menuitem", { name: "Pause", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(more).toBeFocused();
  await expect(dialog).toBeVisible();
  const feedbackDecision14 = answerConfirmation(page, 'dismiss', "bring the next occurrence forward");
  await dialog
    .getByRole("button", { name: "Generate next invoice", exact: true })
    .click();
  await feedbackDecision14;
  expect(writes).toHaveLength(0);
  for (const width of [1440, 768, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(async () =>
        dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      )
      .toBe(true);
    const box = (await dialog.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.width).toBeLessThanOrEqual(width);
    if (width === 320) expect(Math.round(box.height)).toBe(900);
    await page.screenshot({
      path: info.outputPath(`recurrence-detail-${width}.png`),
    });
  }
  await page.evaluate(() => {
    document.documentElement.dataset.theme = "dark";
  });
  await page.screenshot({
    path: info.outputPath("recurrence-detail-dark.png"),
  });
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /Open recurrence: Brisas/ }),
  ).toBeFocused();
});
