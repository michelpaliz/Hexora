import { openToolbarFilters, closeToolbarFilters } from "./toolbar-helpers";
import { answerConfirmation } from './confirmation-test';
import { test, expect, type Page } from "@playwright/test";
async function setup(page: Page, readOnly = false, uncertain = false) {
  const writes: unknown[] = [],
    months: string[] = [];
  let records = [
    {
      id: "w1",
      groupId: "g1",
      displayName: "Amir",
      roleTag: "Gardener",
      defaultHourlyRate: 6,
      currency: "EUR",
      status: "active",
      notes: "Team note",
      operationalRole: "worker",
    },
    {
      id: "w2",
      groupId: "g1",
      displayName: "Owner",
      roleTag: "Manager",
      userId: "u1",
      defaultHourlyRate: 8,
      currency: "EUR",
      status: "active",
      operationalRole: "worker",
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
    const url = new URL(route.request().url()),
      path = url.pathname.replace("/api", "");
    let data: unknown;
    if (path === "/auth/profile")
      data = {
        _id: "u1",
        userName: "tester",
        ...(readOnly
          ? {
              workerAccount: {
                companyId: "g1",
                permissions: ["time_tracking:read"],
              },
            }
          : {}),
      };
    else if (path === "/users/me/preferences")
      data = {
        locale: "en",
        themeMode: "light",
        navigationDisplayMode: "iconsOnly",
      };
    else if (path === "/groups/user/tester")
      data = [
        { _id: "g1", name: "One", ownerId: "u1", userRoles: { u1: "owner" } },
        { _id: "g2", name: "Two" },
      ];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: path.split("/")[2],
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: true },
      };
    else if (path.includes("/time-tracking/workers")) {
      if (route.request().method() !== "GET") {
        const body = route.request().postDataJSON();
        writes.push(body);
        if (uncertain) return route.fulfill({ status: 500, json: {} });
        if (route.request().method() === "POST") {
          const added = { ...body, id: "w3", groupId: "g1" };
          records.push(added);
          data = added;
        } else {
          records = records.map((w) =>
            w.id === path.split("/").at(-1) ? { ...w, ...body } : w,
          );
          data = records.find((w) => w.id === path.split("/").at(-1));
        }
      } else {
        months.push(url.searchParams.get("month") || "");
        data = path.includes("/g2/")
          ? []
          : records.filter((w) => w.status === url.searchParams.get("status"));
      }
    } else if (path.endsWith("/time-entries"))
      data = [
        {
          id: "e1",
          groupId: "g1",
          workerId: "w1",
          startedAt: "2026-12-01T08:00:00Z",
          endedAt: "2026-12-01T10:00:00Z",
          durationMinutes: 120,
          notes: "Garden work",
        },
      ];
    else if (path.endsWith("/totals"))
      data = {
        workerId: "w1",
        totalHours: 2,
        totalPay: 12,
        currency: "EUR",
        advanceAmount: 0,
        netPay: 12,
      };
    else return route.fulfill({ status: 404, json: {} });
    return route.fulfill({ json: data });
  });
  await page.goto("./workers");
  return { writes, months };
}
test("Flutter worker layout, partner classification, monthly hours and retained editing", async ({
  page,
}, testInfo) => {
  const { writes, months } = await setup(page);
  const workspace = page.locator(".workers-workspace"),
    panel = page.locator(".workers-panel");
  const mobile = testInfo.project.name === "mobile";
  // Desktop keeps the split view's hint; narrow layouts never show an empty panel.
  await expect(page.getByText("Select a worker.")).toHaveCount(mobile ? 0 : 1);
  await workspace.getByRole("button", {name:"More actions: Amir",exact:true}).click();
  await expect(page.getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(workspace.getByRole("button", {name:"More actions: Amir",exact:true})).toBeFocused();
  await expect(
    workspace.getByRole("button", { name: "Workers 1", exact: true }),
  ).toBeVisible();
  await workspace
    .getByRole("button", { name: "Partners 1", exact: true })
    .click();
  await expect(
    workspace.getByRole("button", { name: "Owner", exact: true }),
  ).toBeVisible();
  await expect(
    workspace.getByRole("button", { name: "Amir", exact: true }),
  ).toHaveCount(0);
  await workspace
    .getByRole("button", { name: "Workers 1", exact: true })
    .click();
  await openToolbarFilters(page);
  await page.getByLabel("Month", { exact: true }).fill("2026-12");
  await closeToolbarFilters(page);
  await page.getByRole("button", { name: "Next month", exact: true }).click();
  await openToolbarFilters(page);
  await expect(page.getByLabel("Month", { exact: true })).toHaveValue(
    "2027-01",
  );
  await closeToolbarFilters(page);
  await page
    .getByRole("button", { name: "Previous month", exact: true })
    .click();
  await page.screenshot({
    path: testInfo.outputPath("workers-desktop-mobile.png"),
  });
  await page.locator(".workers-directory").getByRole("button", { name: /^More actions:/ }).first().click();
  await page.getByRole("menuitem", { name: "View hours", exact: true }).click();
  await expect(page.getByText("Garden work")).toBeVisible();
  expect(months).toContain("2026-12");
  await page.getByRole("button", { name: "Back to workers", exact: true }).click();
  await workspace.getByRole("button", { name: "Amir", exact: true }).click();
  await panel.getByLabel("Name", { exact: true }).fill("Amir updated");
  await page.evaluate(() => {
    document.documentElement.dataset.theme = "dark";
  });
  await page.screenshot({ path: testInfo.outputPath("workers-edit-dark.png") });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(writes).toEqual([]);
});
/** Narrow layouts show the saved worker's detail view; Back returns to the list. */
async function expectListed(page: Page, name: string) {
  const back = page.locator(".workers-detail-header").getByRole("button");
  if (await back.isVisible()) {
    await back.click();
    await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
    await page.getByRole("button", { name, exact: true }).click();
  } else await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
}
test("creates and edits workers with confirmation; drafts survive tabs", async ({
  page,
}) => {
  const { writes } = await setup(page);
  const panel = page.locator(".workers-panel");
  await page
    .locator(".workers-heading")
    .getByRole("button", { name: "Add worker", exact: true })
    .click();
  await panel.getByLabel("Name", { exact: true }).fill("Trejo");
  await panel.getByLabel("Hourly rate", { exact: true }).fill("6");
  await panel.getByLabel("Currency (three-letter code)").fill("EUR");
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page.getByRole("tab", { name: /^Workers(?: Unsaved)?$/ }).click();
  await expect(panel.getByLabel("Name", { exact: true })).toHaveValue("Trejo");
  const feedbackDecision1 = answerConfirmation(page, 'accept');
  await panel.getByRole("button", { name: "Save worker", exact: true }).click();
  await feedbackDecision1;
  await expectListed(page, "Trejo");
  expect(writes).toHaveLength(1);
  await panel.getByLabel("Name", { exact: true }).fill("Trejo updated");
  const feedbackDecision2 = answerConfirmation(page, 'accept');
  await panel.getByRole("button", { name: "Save worker", exact: true }).click();
  await feedbackDecision2;
  await expectListed(page, "Trejo updated");
  expect(writes).toHaveLength(2);
});
test("read-only worker permission does not expose writes", async ({ page }) => {
  const { writes } = await setup(page, true);
  await expect(
    page.getByRole("button", { name: "Add worker", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Amir", exact: true }).click();
  await expect(
    page.locator(".worker-editor").getByLabel("Name", { exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Save worker", exact: true }),
  ).toBeDisabled();
  expect(writes).toEqual([]);
});
test("ambiguous worker creation retains input and blocks duplicate submissions", async ({
  page,
}) => {
  const { writes } = await setup(page, false, true);
  const panel = page.locator(".workers-panel");
  await page
    .locator(".workers-heading")
    .getByRole("button", { name: "Add worker", exact: true })
    .click();
  await panel.getByLabel("Name", { exact: true }).fill("Samir");
  const feedbackDecision3 = answerConfirmation(page, 'accept');
  await panel.getByRole("button", { name: "Save worker", exact: true }).click();
  await feedbackDecision3;
  await expect(panel.getByRole("status")).toContainText("Could not confirm");
  await expect(panel.getByLabel("Name", { exact: true })).toHaveValue("Samir");
  await expect(
    panel.getByRole("button", { name: "Save worker", exact: true }),
  ).toBeDisabled();
  expect(writes).toHaveLength(1);
});

test("dirty worker drafts guard business switching", async ({ page }) => {
  await setup(page);
  await page.getByRole("button", { name: "Amir", exact: true }).click();
  await page.locator(".worker-editor").getByLabel("Name", { exact: true }).fill("Unsaved name");
  const feedbackDecision4 = answerConfirmation(page, 'dismiss');
  await page.getByLabel("Business", { exact: true }).selectOption("g2");
  await feedbackDecision4;
  await expect(page.getByLabel("Business", { exact: true })).toHaveValue("g1");
  await expect(page.locator(".worker-editor").getByLabel("Name", { exact: true })).toHaveValue("Unsaved name");
});

test("compact worker rows, locale rates, row selection and mobile detail navigation", async ({ page }, testInfo) => {
  await setup(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const row = page.locator(".workers-rows > li").filter({ hasText: "Amir" });
  // Neutral, locale-formatted hourly rate; green reserved for the active status.
  await expect(row.locator(".worker-rate")).toHaveText("€6.00/h");
  const rateColor = await row.locator(".worker-rate").evaluate((el) => getComputedStyle(el).color);
  const activeColor = await row.locator(".worker-status").evaluate((el) => getComputedStyle(el).color);
  expect(rateColor).not.toBe(activeColor);
  await expect(row.locator(".worker-description")).toContainText("Gardener");
  expect((await row.boundingBox())!.height).toBeLessThanOrEqual(64);
  // One page only: no pagination controls; refresh lives in the footer.
  await expect(page.getByRole("button", { name: "Next", exact: true })).toHaveCount(0);
  await expect(page.locator(".workers-footer").getByRole("button", { name: "Refresh", exact: true })).toBeVisible();
  await expect(page.locator(".workers-toolbar").getByRole("button", { name: "Refresh", exact: true })).toHaveCount(0);
  // Opening the actions menu does not select the row.
  await row.getByRole("button", { name: "More actions: Amir", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "Edit worker", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".worker-editor")).toHaveCount(0);
  if (testInfo.project.name === "mobile") {
    await expect(page.locator(".compact-filter-trigger")).toHaveAccessibleName("Filters");
    expect((await page.locator(".compact-filter-trigger").boundingBox())!.width).toBeLessThan(48);
    await row.getByRole("button", { name: "More actions: Amir", exact: true }).click();
    await expect(page.locator(".row-actions-sheet")).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: testInfo.outputPath("worker-actions-sheet.png") });
    await page.keyboard.press("Escape");
    // Clicking the rate area (not the name) still opens the full-width detail.
    await row.locator(".worker-rate").click({ force: true });
    await expect(page.locator(".workers-mobile-detail .worker-editor")).toBeVisible();
    await expect(page.locator(".workers-directory")).toHaveCount(0);
    await page.waitForTimeout(300); // let the entry transition finish
    await page.screenshot({ path: testInfo.outputPath("worker-detail-mobile.png") });
    await page.locator(".workers-detail-header").getByRole("button").click();
    await expect(page.locator(".workers-directory")).toBeVisible();
  } else {
    await row.locator(".worker-avatar").click();
    await expect(page.locator(".workers-panel .worker-editor")).toBeVisible();
    await expect(row).toHaveAttribute("data-selected", "true");
  }
  await page.screenshot({ path: testInfo.outputPath("workers-list.png"), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});
