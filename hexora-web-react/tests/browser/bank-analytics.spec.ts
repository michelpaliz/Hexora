import { test, expect, type Page } from "@playwright/test";
import {
  applyAnalyticsFilters,
  openAnalyticsFilters,
} from "./bank-analytics-helpers";

const month = (year: number, m: number, income: number, expense: number) => ({
  year,
  month: m,
  income,
  expense,
  net: income - expense,
  count: 3,
});
// 2024: every month; 2025: five months with a negative net; 2026: running year with a gap.
const months = [
  ...Array.from({ length: 12 }, (_, i) => month(2024, i + 1, 1000 + i * 50, 800)),
  ...[2, 3, 6, 9, 11].map((m) => month(2025, m, 500, 900)),
  ...[1, 2, 4, 5].map((m) => month(2026, m, 1800, 600)),
];
const years = [2024, 2025, 2026].map((year) => {
  const rows = months.filter((m) => m.year === year);
  const income = rows.reduce((s, r) => s + r.income, 0),
    expense = rows.reduce((s, r) => s + r.expense, 0);
  return { year, income, expense, net: income - expense, count: rows.length * 3 };
});

async function setup(page: Page, summaryCalls: string[] = [], themeMode = "light") {
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    let data: unknown;
    if (path === "/api/auth/profile") data = { _id: "u1", userName: "tester" };
    else if (path === "/api/users/me/preferences")
      data = { locale: "en", themeMode, navigationDisplayMode: "iconsOnly" };
    else if (path === "/api/groups/user/tester")
      data = [{ _id: "g1", name: "Bank business", features: { premiumBanking: true } }];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: true },
      };
    else if (path === "/api/statements")
      data = {
        count: 1,
        batches: [{ _id: "i1", groupId: "g1", originalName: "statement.xlsx", entryCount: 60 }],
      };
    else if (path === "/api/statements/i1/summary") {
      summaryCalls.push(url.search);
      const year = Number(url.searchParams.get("year")) || null;
      const m = Number(url.searchParams.get("month")) || null;
      data = {
        batchId: "i1",
        years: years.filter((y) => !year || y.year === year),
        months: months.filter((r) => (!year || r.year === year) && (!m || r.month === m)),
        topMerchants: { income: [{ merchant: "Garden customer", total: 1200, count: 3 }], expense: [] },
      };
    } else return route.fulfill({ status: 404, json: {} });
    await route.fulfill({ json: data });
  });
}

async function noOverflow(page: Page) {
  const problems = await page.evaluate(() => {
    const out: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push("page");
    for (const el of document.querySelectorAll<HTMLElement>(
      ".bank-analytics :is(.analytics-card, .analytics-kpi, .analytics-filter-bar, .analytics-selection)",
    )) {
      if (el.scrollWidth > el.clientWidth + 1) out.push(el.className);
      const r = el.getBoundingClientRect();
      if (r.right > innerWidth + 1 || r.left < -1) out.push(`${el.className} outside`);
    }
    // Axis labels never collide with each other.
    for (const svg of document.querySelectorAll(".bank-analytics svg")) {
      const labels = [...svg.querySelectorAll<SVGTextElement>("text[text-anchor='middle']")].map((t) => t.getBoundingClientRect());
      for (let i = 1; i < labels.length; i++)
        if (labels[i].left < labels[i - 1].right - 0.5) out.push("axis labels overlap");
    }
    return out;
  });
  expect(problems).toEqual([]);
}

for (const width of [320, 360, 390, 430, 768, 1024, 1440])
  test(`financial summary fits ${width}px without overflow`, async ({ page, isMobile }) => {
    test.skip(isMobile && width > 430, "phone emulation covers phone widths");
    await page.setViewportSize({ width, height: 900 });
    await setup(page);
    await page.goto("./bankOverview");
    const graphs = page.getByRole("region", { name: "Bank graphs", exact: true });
    await expect(graphs.getByRole("heading", { name: "Overview", exact: true })).toBeVisible();
    // Banco sections share one row.
    const tabs = page.locator(".bank-workspace .section-tabs button");
    await expect(tabs).toHaveCount(3);
    const tops = await tabs.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
    // KPIs: net cash flow leads, signed, never labelled as profit.
    const kpis = graphs.locator(".bank-graph-metrics");
    await expect(kpis.locator(".analytics-kpi").first()).toContainText("Net cash flow");
    await expect(kpis).not.toContainText(/profit/i);
    await expect(graphs.locator(".analytics-notice").first()).toContainText("don't specify a currency");
    await expect(graphs.locator(".analytics-card")).toHaveCount(4);
    // Incomplete years are flagged; gaps are not drawn as zero.
    await expect(graphs.getByRole("button", { name: /^2025 \(Movements in 5 of 12 months\)/ })).toHaveCount(2);
    await expect(graphs.getByRole("button", { name: /^2026 \(In progress\)/ }).first()).toBeVisible();
    await expect(graphs.getByRole("button", { name: /^March 2026: No data$/ })).toBeVisible();
    await noOverflow(page);
    if (width <= 430) {
      for (const target of await page.locator(".analytics-filter-bar :is(button, select)").all())
        expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(isMobile ? 44 : 36);
    }
  });

test("tap to inspect, drill down into a year and keep pending filters separate", async ({ page }) => {
  const calls: string[] = [];
  await setup(page, calls);
  await page.goto("./bankOverview");
  const graphs = page.getByRole("region", { name: "Bank graphs", exact: true });
  const net = graphs.getByRole("group", { name: "Net cash flow by period", exact: true });
  const bar2025 = net.getByRole("button", { name: /^2025/ });
  await bar2025.click();
  await expect(bar2025).toHaveAttribute("aria-pressed", "true");
  // Both period charts share the selection.
  await expect(
    graphs.getByRole("group", { name: "Incoming and outgoing by period", exact: true }).getByRole("button", { name: /^2025/ }),
  ).toHaveAttribute("aria-pressed", "true");
  const selection = graphs.locator(".analytics-selection");
  await expect(selection).toContainText("Selected period: 2025");
  await expect(selection).toContainText("−2,000.00");
  const tooltip = graphs.locator(".analytics-tooltip[data-visible]").first();
  await expect(tooltip).toContainText("Movements in 5 of 12 months");
  const box = (await tooltip.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  // Keyboard: arrows move between periods, Escape clears the selection.
  await bar2025.focus();
  await page.keyboard.press("ArrowRight");
  await expect(net.getByRole("button", { name: /^2026/ })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Escape");
  await expect(selection).toHaveCount(0);
  await bar2025.click();
  const before = calls.length;
  await selection.getByRole("button", { name: "View months of 2025", exact: true }).click();
  await expect.poll(() => calls.slice(before).some((q) => new URLSearchParams(q).get("year") === "2025")).toBe(true);
  await expect(graphs.getByRole("list", { name: "Applied filters" })).toContainText("Year: 2025");
  await expect(graphs.getByRole("heading", { name: "Incoming and outgoing by month" })).toBeVisible();
  // Pending edits never request data until applied.
  await openAnalyticsFilters(page);
  const pending = calls.length;
  await graphs.getByLabel("Year", { exact: true }).fill("2024");
  await graphs.getByLabel("Month", { exact: true }).selectOption("3");
  await page.waitForTimeout(300);
  expect(calls.length).toBe(pending);
  await applyAnalyticsFilters(page);
  await expect.poll(() => calls.slice(pending).some((q) => new URLSearchParams(q).get("month") === "3")).toBe(true);
  await graphs.getByRole("button", { name: "Remove filter Year: 2024", exact: true }).click();
  await expect(graphs.getByRole("list", { name: "Applied filters" })).toHaveCount(0);
  await expect(graphs.getByRole("heading", { name: "Incoming and outgoing by year" })).toBeVisible();
});

test("dark theme uses the dark series steps and sign colours", async ({ page }) => {
  await setup(page, [], "dark");
  await page.goto("./bankOverview");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const graphs = page.getByRole("region", { name: "Bank graphs", exact: true });
  await expect.poll(() => graphs.locator(".analytics-bar[data-sign='negative']").count()).toBeGreaterThan(0);
  const fills = await graphs.locator(".analytics-bar").evaluateAll((els) =>
    [...new Set(els.map((e) => `${e.getAttribute("data-series") ?? e.getAttribute("data-sign")}:${getComputedStyle(e).fill}`))].sort(),
  );
  expect(fills).toEqual(
    expect.arrayContaining([
      "incoming:rgb(59, 130, 246)",
      "outgoing:rgb(208, 112, 208)",
      "negative:rgb(255, 154, 171)",
      "positive:rgb(121, 206, 138)",
    ]),
  );
});
