import { answerConfirmation, autoConfirm } from './confirmation-test';
import { test, expect, type Page } from "@playwright/test";
import { openAnalyticsFilters, applyAnalyticsFilters, closeAnalyticsFilters } from "./bank-analytics-helpers";
async function setup(page: Page, denied = false) {
  const calls: string[] = [];
  const uploads: string[] = [];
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
    let data: unknown = {};
    if (path === "/auth/profile") data = { _id: "u1", userName: "tester" };
    else if (path === "/users/me/preferences")
      data = { locale: "en", navigationDisplayMode: "iconsOnly" };
    else if (path === "/groups/user/tester")
      data = [
        { _id: "g1", name: "One", features: { premiumBanking: !denied } },
      ];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: true },
      };
    else if (path.startsWith("/statements")) {
      calls.push(url.pathname + url.search);
      if (path === "/statements")
        data = {
          count: 1,
          batches: [
            {
              _id: "b1",
              groupId: "g1",
              originalName: "Bank.xlsx",
              entryCount: 1,
            },
          ],
        };
      else if (path === "/statements/b1/summary")
        data = {
          batchId: "b1",
          years: [{ year: 2026, income: 120, expense: 20, net: 100, count: 1 }],
          months: [
            {
              year: 2026,
              month: 12,
              income: 120,
              expense: 20,
              net: 100,
              count: 1,
            },
          ],
          topMerchants: {
            income: [{ merchant: "Client", total: 120, count: 1 }],
            expense: [],
          },
        };
      else if (path === "/statements/b1/status")
        data = {
          lastDate: "2026-12-01",
          daysSince: 2,
          thresholdDays: 3,
          stale: false,
        };
      else if (path === "/statements/import") {
        uploads.push(route.request().postData() || "");
        data = { batchId: "b2", groupId: "g1", inserted: 2 };
      } else
        data = {
          items: [
            {
              _id: "e1",
              groupId: "g1",
              amount: 120,
              date: "2026-12-01",
              description: "Payment",
            },
          ],
          page: 1,
          total: 1,
          totalPages: 1,
        };
    }
    await route.fulfill({ json: data });
  });
  return { calls, uploads };
}
test("all bank destinations render and advanced reports use scoped server data", async ({
  page,
}) => {
  const { calls } = await setup(page);
  for (const [route, report] of [
    ["bankOverview", "overview"],
    ["bankSplit", "split"],
    ["bankVolume", "volume"],
    ["bankTicket", "ticket"],
    ["bankTrends", "trends"],
    ["bankLinked", "linked"],
    ["bankActivity", "activity"],
    ["bankMerchants", "merchants"],
  ]) {
    await page.goto("./" + route);
    await expect(
      page.locator(".bank-analytics").getByLabel("Report", { exact: true }),
    ).toHaveValue(report);
    await expect(page.locator(".bank-graph").first()).toBeVisible();
  }
  await page.goto("./bankStatus");
  await expect(
    page.getByRole("cell", { name: "Fresh", exact: true }),
  ).toBeVisible();
  await page.goto("./bankComparison");
  await openAnalyticsFilters(page);
  await page.getByLabel("Year", { exact: true }).fill("2026");
  await applyAnalyticsFilters(page);
  await expect(page.locator(".bank-analytics tbody tr")).toHaveCount(12);
  expect(
    calls.some(
      (url) =>
        url.includes("date_from=2026-12-26") &&
        url.includes("date_to=2027-01-21"),
    ),
  ).toBe(true);
  expect(calls.every((url) => url.includes("groupId=g1"))).toBe(true);
  await page.screenshot({
    path: test.info().outputPath("bank-comparison.png"),
  });
});
test("Excel import requires explicit confirmation and sends business scope", async ({
  page,
}) => {
  const { uploads } = await setup(page);
  await page.goto("./bankImport");
  await page
    .getByLabel("Excel file")
    .setInputFiles({
      name: "statement.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: Buffer.from("fixture"),
    });
  expect(uploads).toHaveLength(0);
  const feedbackDecision1 = answerConfirmation(page, 'dismiss');
  await page
    .getByRole("button", { name: "Import statement", exact: true })
    .click();
  await feedbackDecision1;
  expect(uploads).toHaveLength(0);
  const feedbackDecision2 = answerConfirmation(page, 'accept');
  await page
    .getByRole("button", { name: "Import statement", exact: true })
    .click();
  await feedbackDecision2;
  await expect(page.getByRole("status")).toContainText("Statement imported");
  expect(uploads).toHaveLength(1);
  expect(uploads[0]).toContain('name="groupId"\r\n\r\ng1');
});
test("restricted direct bank routes do not load statement data", async ({
  page,
}) => {
  const { calls } = await setup(page, true);
  for (const route of [
    "bankImport",
    "bankStatus",
    "bankComparison",
    "bankTicket",
  ]) {
    await page.goto("./" + route);
    await expect(
      page.getByRole("heading", {
        name: "Banking access restricted",
        exact: true,
      }),
    ).toBeVisible();
  }
  expect(calls).toHaveLength(0);
});

test("failed import retains file and blocks an uncertain duplicate", async ({
  page,
}) => {
  await setup(page);
  let writes = 0;
  await page.route("**/api/statements/import?*", async (route) => {
    writes++;
    await route.fulfill({ status: 503, json: { error: "Unavailable" } });
  });
  await page.goto("./bankImport");
  await page
    .getByLabel("Excel file")
    .setInputFiles({
      name: "statement.xlsx",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("fixture"),
    });
  await autoConfirm(page);
  await page
    .getByRole("button", { name: "Import statement", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("could not be confirmed");
  await expect(
    page.getByRole("button", { name: "Import statement", exact: true }),
  ).toBeDisabled();
  expect(writes).toBe(1);
});

test('tree leaves activate report tabs and retain filter state',async({page},info)=>{
 await setup(page);await page.goto('./bankOverview');
 // Phones open the navigation drawer from the top bar; desktop expands the rail.
 if(info.project.name==='mobile') await page.locator('.global-bottom-bar').getByRole('button',{name:'Menu',exact:true}).click();
 else await page.locator('.sidebar > .sidebar-header').click();
 const tree=page.getByRole('navigation',{name:'Menu',exact:true});
 await tree.getByRole('button',{name:'Performance',exact:true}).click();
 await tree.getByRole('button',{name:'Volume',exact:true}).click();
 await expect(page).toHaveURL(/bankVolume/);
 if(info.project.name==='mobile' && await tree.isVisible()) await page.keyboard.press('Escape');
 await openAnalyticsFilters(page);
 await page.getByLabel('Year',{exact:true}).fill('2026');
 await applyAnalyticsFilters(page);
 await page.locator('.bank-analytics').getByLabel('Report',{exact:true}).selectOption('ticket');
 if(info.project.name==='mobile'){await page.locator('.tab-history summary').click();await page.locator('.workspace-switcher-row').getByRole('button',{name:'Volume',exact:true}).first().click();}
 else await page.getByRole('tab',{name:'Volume',exact:true}).click();
 await expect(page.locator('.bank-analytics').getByLabel('Report',{exact:true})).toHaveValue('volume');
 await openAnalyticsFilters(page);
 await expect(page.getByLabel('Year',{exact:true})).toHaveValue('2026');
 await closeAnalyticsFilters(page);
});
