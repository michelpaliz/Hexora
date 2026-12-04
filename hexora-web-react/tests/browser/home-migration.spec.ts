import { test, expect, type Page } from "@playwright/test";
const financeSummary = (total: number, groupId = "g1") => ({ groupId, count: 3, subtotal: total / 1.21, taxTotal: total - total / 1.21, total, mismatchCount: 0 });
async function setup(page: Page, member = false, es = false, role?: string) {
  const requests: string[] = [];
  const writes: string[] = [];
  const day = new Date().toISOString().slice(0, 10);
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url()),
      path = url.pathname;
    requests.push(path);
    if (route.request().method() !== "GET") writes.push(path);
    let data: unknown;
    if (path === "/api/auth/profile")
      data = {
        _id: "u1",
        userName: "tester",
        name: "Helen",
        location: "Madrid",
      };
    else if (path === "/api/users/me/preferences")
      data = {
        locale: es ? "es" : "en",
        themeMode: es ? "dark" : "light",
        navigationDisplayMode: "iconsOnly",
      };
    else if (path === "/api/groups/user/tester")
      data = [
        {
          _id: "g1",
          name: "Garden business",
          features: { premiumAiChat: true },
        },
        { _id: "g2", name: "Other business" },
      ];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: path.split("/")[3],
        currentUserRole: role ?? (member ? "member" : "owner"),
        permissions: { canViewAllData: !member, canManageBilling: !member },
      };
    else if (path === "/api/groups/g1")
      data = {
        _id: "g1",
        features: {
          businessHours: {
            start: "08:00",
            end: "17:00",
            timezone: "Europe/Madrid",
          },
        },
      };
    else if (path.startsWith("/api/invoices/group/"))
      data = [
        {
          id: "i1",
          groupId: path.split("/").at(-1),
          invoiceNumber: "INV-42",
          clientName: "Garden client",
          status: "issued",
          currency: "EUR",
          total: 120,
          issueDate: day,
          paymentStatus: "pending",
        },
      ];
    else if (path === "/api/clients") data = [];
    else if (path.startsWith("/api/billing-profiles/group/"))
      data = { groupId: path.split("/").at(-1), legalName: "Garden SL" };
    else if (path === "/api/invoices/summary") data = financeSummary(1500, url.searchParams.get("groupId") || "g1");
    else if (path === "/api/expenses/summary-totals") data = financeSummary(300, url.searchParams.get("groupId") || "g1");
    else if (path === "/api/agenda/work")
      data = {
        items: [
          {
            id: "e1",
            groupId: url.searchParams.get("groupId"),
            title: "Garden visit",
            startDate: `${day}T10:00:00Z`,
            endDate: `${day}T11:00:00Z`,
            ownerId: "u1",
          },
        ],
        total: 1,
        hasMore: false,
      };
    else if (path.startsWith("/api/events/group/"))
      data = [
        {
          id: "t1",
          groupId: path.split("/").at(-1),
          title: "Check irrigation",
          startDate: `${day}T10:00:00Z`,
          endDate: `${day}T11:00:00Z`,
          ownerId: "u1",
        },
      ];
    else if (path.endsWith("/private-documents"))
      data = {
        items: [
          {
            id: "d1",
            groupId: path.split("/")[3],
            title: "Insurance policy",
            fileName: "policy.pdf",
            category: "insurance",
            createdAt: `${day}T10:00:00Z`,
          },
        ],
      };
    else if (path === "/api/announcements")
      data = {
        announcements: [
          {
            title: es ? "Actualización publicada" : "Published update",
            description: "Verified product news",
            content: "More information",
          },
        ],
      };
    else if (path === "/api/weather/Madrid")
      data = {
        location: "Madrid",
        forecast: [
          { date: day, minTemp: 10, maxTemp: 18, skyDescription: "Clear" },
        ],
      };
    else if (path === "/api/statements")
      data = {
        count: 1,
        batches: [{ _id: "batch", groupId: "g1", entryCount: 4 }],
      };
    else if (path === "/api/statements/batch/summary")
      data = {
        batchId: "batch",
        months:
          url.searchParams.get("year") === "2026"
            ? [
                { year: 2026, month: 1, income: 1500, expense: 100, net: 1400, count: 2 },
                { year: 2026, month: 3, income: 500, expense: 500, net: 0, count: 2 },
              ]
            : [],
        topMerchants: { income: [], expense: [] },
        years: [
          { year: 2026, income: 2000, expense: 600, net: 1400, count: 4 },
        ],
      };
    else return route.fulfill({ status: 404, json: {} });
    return route.fulfill({ json: data });
  });
  await page.goto("./");
  await expect(page.locator(".business-home")).toBeVisible();
  return { requests, writes };
}
const section = (page: Page, id: string) => page.locator(`#home-tab-${id}`).click();
test("Home sections load on demand and preserve internal selection across workspace tabs", async ({ page }, info) => {
  const { requests, writes } = await setup(page);
  await expect(page.locator('#home-tab-summary')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#home-agenda')).toBeVisible();
  await expect(page.locator('#home-activity')).toBeVisible();
  for (const id of ['business', 'finance', 'bank', 'documents', 'news', 'assistant', 'work-info'])
    await expect(page.locator(`#home-${id}`)).toHaveCount(0);
  expect(requests).not.toContain('/api/statements');
  expect(requests).not.toContain('/api/groups/g1/private-documents');
  const workspaceTabs = await page.locator('.workspace-tabs [role="tab"]').count();
  await section(page, 'agenda');
  await expect(page.getByText('Check irrigation', { exact: true })).toBeVisible();
  await expect(page.locator('#home-work-info')).toBeVisible();
  await section(page, 'documents');
  await expect(page.getByText('Insurance policy', { exact: true })).toBeVisible();
  const documentRequests = requests.filter(p => p === '/api/groups/g1/private-documents').length;
  await section(page, 'finance');
  await expect(page.locator('#home-finance')).toContainText('€1,500');
  await expect(page.locator('#home-bank')).toContainText('€2,000');
  await section(page, 'documents');
  await expect(page.getByText('Insurance policy', { exact: true })).toBeVisible();
  expect(requests.filter(p => p === '/api/groups/g1/private-documents').length).toBe(documentRequests);
  await section(page, 'finance');
  await expect(page.locator('.workspace-tabs [role="tab"]')).toHaveCount(workspaceTabs);
  await page.locator('#home-bank').getByRole('button', { name: 'Use in assistant', exact: true }).click();
  await expect(page.locator('#home-tab-assistant')).toHaveAttribute('aria-selected', 'true');
  await page.getByLabel('Your question', { exact: true }).fill('Explain the yearly movement');
  await page.getByRole('button', { name: 'Review in AI Assistant', exact: true }).click();
  await expect(page.getByRole('textbox').first()).toHaveValue(/bank_statement_analytics/);
  await page.getByRole('tab', { name: 'Home', exact: true }).click();
  await expect(page.locator('#home-tab-assistant')).toHaveAttribute('aria-selected', 'true');
  await section(page, 'summary');
  await page.screenshot({ path: info.outputPath('home-tabs-summary.png') });
  await page.setViewportSize({ width: 320, height: 800 });
  await page.locator('#home-tab-summary').focus();
  await page.keyboard.press('End');
  await expect(page.locator('#home-tab-news')).toBeFocused();
  await expect(page.locator('#home-news')).toBeVisible();
  const bounds = await page.locator('#home-tab-news').boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(321);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(writes).toEqual([]);
});
test("workday has clear week navigation and empty states on narrow screens", async ({
  page,
}, info) => {
  const { writes } = await setup(page);
  await section(page, "agenda");
  const agenda = page.locator("#home-agenda");
  await expect(agenda.getByText("Garden visit", { exact: true })).toHaveCount(
    1,
  );
  await expect(agenda.locator('.home-operational-summary strong')).toHaveText(['1','0','1']);
  if(info.project.name === 'desktop') expect(await agenda.locator('.home-week-controls').evaluate(el => el.getBoundingClientRect().height)).toBeLessThanOrEqual(40);

  await expect(agenda.locator('[aria-current="date"]')).toHaveCount(1);
  await expect(agenda.getByRole('button', {name:'New event', exact:true})).toBeVisible();
  await expect(agenda.locator('.home-loaded-range')).toContainText('Loaded period');
  await agenda.getByRole("button", { name: "Next week", exact: true }).click();
  await expect(
    agenda.getByText("No events on this day.", { exact: true }),
  ).toBeVisible();
  await agenda.getByRole("button", { name: "Today", exact: true }).click();
  await expect(agenda.getByText("Garden visit", { exact: true })).toHaveCount(
    1,
  );
  await agenda.screenshot({ path: info.outputPath("workday-desktop.png") });
  await page.setViewportSize({ width: 320, height: 900 });
  await page.evaluate(() =>
    document.documentElement.setAttribute("data-theme", "dark"),
  );
  await agenda.scrollIntoViewIfNeeded();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await agenda.screenshot({ path: info.outputPath("workday-mobile.png") });
  expect(writes).toEqual([]);
});

test("bank overview has readable amounts and labelled volume at narrow widths", async ({
  page,
}, info) => {
  const { writes } = await setup(page, false, true);
  await page.getByRole("tab", { name: "Finanzas", exact: true }).click();
  await section(page, "finance");
  const bank = page.locator("#home-bank");
  await expect(bank.locator(".bank-overview-metric")).toHaveCount(4);
  // Volume is shown where the annual table has room; narrow layouts hide it.
  await expect(
    bank.locator(".bank-overview-volume thead th", { hasText: "Volumen" }),
  ).toHaveCount(1);
  if (info.project.name === "desktop")
    await expect(
      bank.getByRole("columnheader", { name: "Volumen", exact: true }),
    ).toBeVisible();
  await expect(bank).toContainText("no es el saldo de la cuenta");
  await expect(bank.locator(".bank-overview-split")).toContainText("76,9");
  await expect(bank.locator(".bank-overview-volume")).toContainText("2000,00");
  await expect(bank.locator(".bank-chart svg")).toBeVisible();
  await page.setViewportSize({ width: 320, height: 800 });
  await bank.scrollIntoViewIfNeeded();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await bank.screenshot({
    path: info.outputPath("bank-overview-dark-mobile.png"),
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.evaluate(() => {
    document.documentElement.dataset.theme = "light";
  });
  await bank.screenshot({ path: info.outputPath("bank-overview-light.png") });
  expect(writes).toEqual([]);
});

test("member workday has agenda and tools without financial or private-document requests", async ({
  page,
}) => {
  const { requests } = await setup(page, true, true);
  await section(page, "agenda");
  await expect(
    page.getByRole("heading", { name: "Tu jornada", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Garden visit", { exact: true })).toBeVisible();
  await section(page, "news");
  await expect(
    page.getByRole("heading", { name: "Novedades", exact: true }),
  ).toBeVisible();
  for (const forbidden of [
    "/api/invoices/summary",
    "/api/expenses/summary-totals",
    "/api/statements",
    "/api/groups/g1/private-documents",
    "/api/invoices/group/g1",
  ])
    expect(requests).not.toContain(forbidden);
  await expect(page.locator("#home-assistant")).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("one failed source does not hide other content and business switch removes old data", async ({
  page,
}) => {
  await setup(page);
  await page.route("**/api/expenses/summary-totals?**", (route) =>
    route.fulfill({ status: 503, json: {} }),
  );
  await page.reload();
  await section(page, "finance");
  await expect(page.locator("#home-finance").getByRole("alert")).toBeVisible();
  await section(page, "documents");
  await expect(page.getByText("Insurance policy", { exact: true })).toBeVisible();
  await section(page, "finance");
  await expect(page.locator("#home-finance")).toContainText("€1,500");
  await page
    .getByRole("combobox", { name: "Business", exact: true })
    .selectOption("g2");
  await expect(
    page.getByText("Garden business", { exact: true }),
  ).not.toBeVisible();
  await expect(page.locator("#home-bank")).toHaveCount(0);
  await expect(page.locator("#home-assistant")).toHaveCount(0);
});

test("supervisor financial read access does not unlock admin documents or AI", async ({
  page,
}) => {
  const { requests } = await setup(page, false, false, "supervisor");
  await section(page, "finance");
  await expect(page.locator("#home-finance")).toContainText("€1,500");
  await expect(page.locator("#home-documents")).toHaveCount(0);
  await expect(page.locator("#home-assistant")).toHaveCount(0);
  await expect(page.locator("#home-bank")).toHaveCount(0);
  expect(requests).not.toContain("/api/groups/g1/private-documents");
  expect(requests).not.toContain("/api/statements");
});

test("bank failure retries the complete summary without presenting partial totals", async ({
  page,
}) => {
  const { writes } = await setup(page);
  let fail = true;
  await page.route("**/api/statements?**", (route) =>
    route.fulfill({
      json: {
        count: 2,
        batches: ["batch", "second"].map((_id) => ({
          _id,
          groupId: "g1",
          entryCount: 4,
        })),
      },
    }),
  );
  await page.route("**/api/statements/second/summary?**", (route) =>
    route.fulfill(
      fail
        ? { status: 503, json: {} }
        : {
            json: {
              batchId: "second",
              years: [
                { year: 2026, income: 100, expense: 20, net: 80, count: 2 },
              ],
              months: [],
              topMerchants: { income: [], expense: [] },
            },
          },
    ),
  );
  await page.reload();
  await section(page, "finance");
  const bank = page.locator("#home-bank");
  await expect(bank.getByRole("alert")).toContainText("could not be loaded");
  await expect(bank).not.toContainText("€2,000");
  await expect(page.locator("#home-finance")).toContainText("€1,500");
  fail = false;
  await bank.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(bank.getByRole("alert")).toHaveCount(0);
  await expect(bank).toContainText("€2,100");
  await expect(bank).toContainText("€620");
  expect(writes).toEqual([]);
});

test("Home accepts a full-length question and opens the assistant without sending it", async ({
  page,
}) => {
  const { writes } = await setup(page);
  await section(page, "assistant");
  const question = "a".repeat(4000);
  await page.getByLabel("Your question", { exact: true }).fill(question);
  await page
    .getByRole("button", { name: "Review in AI Assistant", exact: true })
    .click();
  await expect(page.getByRole("textbox").first()).toHaveValue(question);
  expect(writes).toEqual([]);
});

test("Home shortcuts change the rendered screen without address-bar reload", async ({
  page,
}) => {
  await setup(page);
  // A full document navigation would run this init script again.
  await page.evaluate(
    () =>
      ((
        window as unknown as { homeNavigationMarker: boolean }
      ).homeNavigationMarker = true),
  );
  for (const [label, path] of [
    ["Calendar", "calendar"],
    ["Settings", "settings"],
    ["Telegram", "telegram"],
  ]) {
    await page
      .locator("#home-tools")
      .getByRole("button", { name: label, exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp(`/${path}$`));
    await expect(page.locator(".business-home")).toHaveCount(0);
    expect(
      await page.evaluate(
        () =>
          (window as unknown as { homeNavigationMarker: boolean })
            .homeNavigationMarker,
      ),
    ).toBe(true);
    await page.getByRole("tab", { name: "Home", exact: true }).click();
    await expect(page.locator("#home-tools")).toBeVisible();
  }
});

test("monthly figures use this business and exclusive month bounds; failures never become zero", async ({
  page,
}) => {
  await setup(page);
  let fail = true;
  const queries: URLSearchParams[] = [];
  await page.route("**/api/expenses/summary-totals?**", (route) => {
    queries.push(new URL(route.request().url()).searchParams);
    return route.fulfill(
      fail ? { status: 503, json: {} } : { json: financeSummary(300) },
    );
  });
  await page.reload();
  await section(page, "finance");
  const finance = page.locator("#home-finance");
  await expect(finance.getByRole("alert")).toBeVisible();
  await expect(finance.getByRole("button", { name: /^Difference/ })).toContainText(
    "—",
  );
  const today = new Date();
  const month = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
  expect(queries[0].get("groupId")).toBe("g1");
  expect(queries[0].get("currency")).toBe("EUR");
  expect(queries[0].get("from")).toBe(month(today));
  expect(queries[0].get("to")).toBe(
    month(new Date(today.getFullYear(), today.getMonth() + 1, 1)),
  );
  fail = false;
  await finance.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(finance.getByRole("alert")).toHaveCount(0);
  await expect(finance.getByRole("button", { name: /^Difference/ })).toContainText(
    "€1,200",
  );
});

test("bank summary filters periods, explains gaps and opens a year in Bank", async ({ page }, info) => {
  const { writes } = await setup(page);
  await page.getByRole("tab", { name: "Finance", exact: true }).click();
  await section(page, "finance");
  const bank = page.locator("#home-bank");
  const toolbar = bank.getByRole("toolbar", { name: "Bank summary controls" });
  await expect(toolbar.getByRole("button", { name: "Use in assistant", exact: true })).toBeVisible();
  await expect(bank.locator(".bank-overview-scope")).toContainText("Imported statements: 2026");
  const income = bank.locator(".bank-overview-metric[data-tone=income] strong");
  await expect(income).toHaveText("€2,000.00");
  await toolbar.getByRole("combobox").selectOption("2026");
  await expect(bank.getByRole("button", { name: "Monthly", exact: true })).toHaveAttribute("aria-pressed", "true");
  const chart = bank.locator(".bank-chart svg");
  await chart.focus();
  await chart.press("Home");
  const tooltip = bank.locator(".bank-chart-tooltip");
  await expect(tooltip).toContainText("Jan 2026");
  await expect(tooltip).toContainText("€1,500.00");
  await chart.press("ArrowRight");
  await expect(tooltip).toContainText("not counted as zero");
  await bank.getByLabel("Chart measure").selectOption("net");
  await expect(bank).toContainText("not accounting profit");
  await toolbar.getByRole("combobox").selectOption("range");
  await toolbar.getByLabel("From month").fill("2026-03");
  await toolbar.getByLabel("To month").fill("2026-03");
  await expect(income).toHaveText("€500.00");
  await toolbar.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(toolbar.getByRole("combobox")).toHaveValue("range");
  await expect(income).toHaveText("€500.00");
  await toolbar.getByLabel("From month").fill("2025-11");
  await expect(bank.getByRole("note")).toContainText("not counted as zero");
  await page.screenshot({ path: info.outputPath("bank-dashboard.png"), fullPage: false });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await toolbar.getByRole("combobox").selectOption("all");
  await bank.getByRole("button", { name: "View 2026 transactions", exact: true }).click();
  await expect(page).toHaveURL(/bank/);
  expect(writes).toEqual([]);
});


test("Agenda opens the existing editor on the selected day without saving", async ({page}) => {
  const {writes} = await setup(page);
  await section(page, 'agenda');
  const agenda = page.locator('#home-agenda');
  await agenda.getByLabel('Date', {exact:true}).fill('2026-12-15');
  await agenda.getByRole('button', {name:'New event', exact:true}).click();
  await expect(page).toHaveURL(/\/calendar$/);
  await expect(page.locator('.calendar-event-editor')).toBeVisible();
  await expect(page.locator('.calendar-event-editor input[type="datetime-local"]').first()).toHaveValue('2026-12-15T09:00');
  expect(writes).toEqual([]);
});
