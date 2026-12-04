import {openToolbarFilters,closeToolbarFilters} from "./toolbar-helpers";
import { test, expect, type Page } from "@playwright/test";
async function fixture(page: Page, role = "owner") {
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
        currentUserRole: role,
        permissions: {
          canViewAllData: true,
          canManageBilling: role === "owner",
        },
      };
    else if (url.pathname.endsWith("/time-tracking/workers")) {
      const groupId = url.pathname.split("/")[3];
      const status = url.searchParams.get("status");
      data = Array.from({ length: status === "active" ? 55 : 1 }, (_, i) => ({
        id: `${groupId}-${status}-${i}`,
        groupId,
        displayName: `${groupId} ${status} worker ${i}`,
        status,
        operationalRole: "worker",
        roleTag: "Technician",
        externalId: `REF-${i}`,
        notes: `${groupId} notes`,
        hasAccount: false,
      }));
    } else return route.fulfill({ status: 404, json: {} });
    await route.fulfill({ json: data });
  });
  await page.goto("./");
  await page.getByLabel("Email", { exact: true }).fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.locator(".welcome-business-open").first().click();
  await expect(page.locator(".business-home")).toBeVisible();
}

test("workers search beyond page one, retain filters and isolate businesses", async ({
  page,
}) => {
  await fixture(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("./workers");
  await page
    .getByRole("button", { name: "g1 active worker 0", exact: true })
    .click();
  await expect(
    page.locator(".worker-editor").getByRole("textbox", { name: "Notes", exact: true }),
  ).toHaveValue("g1 notes");
  // Narrow layouts open details full-width; Back restores the list.
  const back = page.locator(".workers-detail-header").getByRole("button");
  if (await back.isVisible()) await back.click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "g1 active worker 16", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Search name, job title or reference…").fill("REF-54");
  await expect(
    page.getByRole("button", { name: "g1 active worker 54", exact: true }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page.getByRole("tab", { name: "Workers", exact: true }).click();
  await expect(
    page.getByLabel("Search name, job title or reference…"),
  ).toHaveValue("REF-54");
  await page
    .getByRole("button", { name: "Clear filters", exact: true })
    .click();
  await openToolbarFilters(page);
  await page.getByLabel("Status", { exact: true }).selectOption("archived");
  await closeToolbarFilters(page);
  await expect(
    page.getByRole("button", { name: "g1 archived worker 0", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Business", { exact: true }).selectOption("g2");
  await expect(
    page.getByRole("button", { name: "g2 active worker 0", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("g1 notes", { exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".workers-workspace")).toBeVisible();
  await page.evaluate(() => {
    document.documentElement.dataset.theme = "dark";
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("members cannot open the worker directory or trigger its API", async ({
  page,
}) => {
  await fixture(page, "member");
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/time-tracking/workers"))
      requests.push(request.url());
  });
  await expect(
    page.getByRole("button", { name: "Workers", exact: true }),
  ).toHaveCount(0);
  await page.goto("./workers");
  await expect(
    page.getByText(
      "You do not have permission to view data for this business.",
    ),
  ).toBeVisible();
  expect(requests).toEqual([]);
});

test("workers distinguish server failure from an empty directory and recover", async ({
  page,
}) => {
  await fixture(page);
  let fail = true;
  await page.route("**/time-tracking/workers?**", (route) =>
    route.fulfill({ status: fail ? 404 : 200, json: fail ? {} : [] }),
  );
  await page.goto("./workers");
  await expect(
    page.getByText("The worker directory is unavailable on this server."),
  ).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.getByText("No workers match these filters.")).toBeVisible();
});
