import { answerConfirmation } from './confirmation-test';
import { test, expect, type Page } from "@playwright/test";
function fixturePdf() {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R 5 0 R 7 0 R] /Count 3 >>",
  ];
  for (let i = 0; i < 3; i++) {
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> >> /Contents ${4 + i * 2} 0 R >>`,
    );
    const stream = `BT /F1 24 Tf 72 700 Td (Original document page ${i + 1}) Tj ET`;
    objects.push(
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    );
  }
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  let body = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((value, i) => {
    offsets.push(body.length);
    body += `${i + 1} 0 obj\n${value}\nendobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((n) => {
    body += `${String(n).padStart(10, "0")} 00000 n \n`;
  });
  return (
    body +
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  );
}

async function switchWorkspace(page: Page, name: string | RegExp) {
  const tab = page.getByRole("tab", {name, exact:true});
  if (await tab.isVisible()) await tab.click();
  else {
    await page.getByLabel("Open tabs", {exact:true}).click();
    await page.locator('.workspace-switcher-row').getByRole('button', {name, exact:true}).click();
  }
}

async function setup(
  page: Page,
  options: {
    readOnly?: boolean;
    totalsError?: boolean;
    uncertain?: boolean;
    entries?: Record<string, unknown>[];
  } = {},
) {
  const writes: {
    method: string;
    path: string;
    body: Record<string, unknown>;
  }[] = [];
  const requests: string[] = [];
  let entries: Record<string, unknown>[] = options.entries ?? [
    {
      id: "e1",
      worker_id: "w1",
      start: "2026-12-01T08:00:00Z",
      end: "2026-12-01T10:00:00Z",
      breakMinutes: 30,
      notes: "Legacy shift",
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
      path = url.pathname.replace("/api", ""),
      method = route.request().method();
    requests.push(url.pathname + url.search);
    let data: unknown;
    if (path === "/auth/profile")
      data = {
        _id: "u1",
        userName: "tester",
        ...(options.readOnly
          ? {
              workerAccount: {
                companyId: "g1",
                permissions: ["time_tracking:read"],
              },
            }
          : {}),
      };
    else if (path === "/users/me/preferences")
      data = { locale: "en", navigationDisplayMode: "iconsOnly" };
    else if (path === "/groups/user/tester")
      data = [{ _id: "g1", name: "One" }];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: true },
      };
    else if (path.includes("/time-tracking")) {
      if (method !== "GET") {
        const body =
          method === "DELETE" || path.endsWith("/import-excel/preview")
            ? {}
            : route.request().postDataJSON();
        writes.push({ method, path, body });
        if (options.uncertain) return route.fulfill({ status: 500, json: {} });
        if (path.endsWith("/import-excel/preview"))
          return route.fulfill({
            json: {
              ok: true,
              worker: { id: "w1" },
              month: "2026-12",
              timeZone: "Europe/Madrid",
              warnings: ["Review the shift times"],
              invalidRowCount: 0,
              entries: [
                {
                  rowNumber: 2,
                  date: "2026-12-03",
                  startTime: "08:00",
                  endTime: "10:00",
                  startedAt: "2026-12-03T07:00:00Z",
                  endedAt: "2026-12-03T09:00:00Z",
                  breakMinutes: 0,
                  notes: "Imported shift",
                  issues: [],
                },
              ],
            },
          });
        if (path.endsWith("/import-excel/confirm"))
          return route.fulfill({ json: { importedCount: 1 } });
        if (path.includes("/time-entries")) {
          if (method === "DELETE") {
            entries = entries.filter((e) => e.id !== path.split("/").at(-1));
            return route.fulfill({ status: 204 });
          }
          data = {
            ...body,
            id: method === "POST" ? "e2" : path.split("/").at(-1),
            groupId: "g1",
            workerId: "w1",
          };
          entries =
            method === "POST"
              ? [...entries, data as Record<string, unknown>]
              : entries.map((e) =>
                  e.id === (data as { id: string }).id
                    ? (data as Record<string, unknown>)
                    : e,
                );
        } else
          data = {
            id: "w1",
            groupId: "g1",
            displayName: "Amir",
            status: "active",
            ...body,
          };
      } else if (path.endsWith("/workers"))
        data = [
          {
            id: "w1",
            groupId: "g1",
            displayName: "Amir",
            status: "active",
            currency: "EUR",
          },
        ];
      else if (path.endsWith("/time-entries"))
        data = url.searchParams.get("month") === "2026-12" ? entries : [];
      else if (path.endsWith("/totals")) {
        if (options.totalsError)
          return route.fulfill({ status: 403, json: {} });
        data = {
          totalHours:
            url.searchParams.get("month") === "2026-12" ? "1.50" : "0",
          totalPay: url.searchParams.get("month") === "2026-12" ? "15.00" : "0",
          advanceAmount: "0",
          netPay: url.searchParams.get("month") === "2026-12" ? "15" : "0",
          currency: "EUR",
        };
      } else if (path.includes("/export/pdf/"))
        return route.fulfill({
          contentType: "application/pdf",
          body: fixturePdf(),
        });
      else if (path.endsWith("/export"))
        return route.fulfill({
          contentType:
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          body: "fixture-excel-bytes",
        });
      else return route.fulfill({ status: 404, json: {} });
    } else return route.fulfill({ status: 404, json: {} });
    await route.fulfill({ json: data });
  });
  await page.goto("./workers");
  await expect(page.locator(".workers-directory")).toBeVisible();
  const mobileFilters = page.getByRole("button", {name:"Filters", exact:true});
  if (await mobileFilters.isVisible()) await mobileFilters.click();
  await page.getByLabel("Month", { exact: true }).fill("2026-12");
  const filterDialog = page.getByRole("dialog");
  if (await filterDialog.isVisible()) await filterDialog.getByRole("button", {name:"Close", exact:true}).last().click();
  await page
    .locator(".workers-directory")
    .getByRole("button", { name: /^More actions:/ })
    .first()
    .click();
  await page.getByRole("menuitem", { name: "View hours", exact: true }).click();
  await page.locator(".hours-options > summary").click();
  return { writes, requests };
}
test("annual list remains available on phones and payroll downloads without opening a preview", async ({
  page,
}) => {
  const { writes, requests } = await setup(page);
  await page.setViewportSize({ width: 320, height: 900 });
  const overview = page.locator(".worker-hours-overview");
  const toggle = overview.getByRole("button", { name: "View all 12 months" });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(overview.locator(".hours-month-table tbody tr")).toHaveCount(12);
  await expect(
    overview.locator(".hours-month-table tbody tr").last(),
  ).toContainText("1.5h");
  await overview.getByRole("button", { name: "May", exact: true }).click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(
    overview.getByRole("heading", { name: "May 2026" }),
  ).toBeVisible();
  await overview.getByLabel("Month", { exact: true }).selectOption("2026-12");
  await page.locator(".hours-options > summary").click();
  await page.locator(".hours-export > summary").click();
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download payroll PDF", exact: true })
    .click();
  expect((await download).suggestedFilename()).toBe(
    "hours-w1-2026-12-payroll.pdf",
  );
  await expect(page.locator(".hours-pdf")).toHaveCount(0);
  expect(
    requests.some(
      (p) =>
        p.includes("/export/pdf/preview?") &&
        p.includes("workerId=w1") &&
        p.includes("month=2026-12"),
    ),
  ).toBe(true);
  expect(writes).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("opens legacy hours, keeps entries on totals error, and navigates months", async ({
  page,
}) => {
  await setup(page, { totalsError: true });
  const panel = page.locator(".worker-hours");
  await expect(panel.getByText("Legacy shift")).toBeVisible();
  await expect(
    panel.getByText("Could not load the payment summary."),
  ).toBeVisible();
  await expect(panel.getByText("1 h 30 min", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Next month", exact: true }).click();
  await expect(panel.getByText("Legacy shift")).toHaveCount(0);
  await expect(
    panel.getByText("No hours recorded for this month."),
  ).toBeVisible();
});
test("creates, edits, deletes, saves monthly advance and exports only this worker", async ({
  page,
}, info) => {
  const { writes, requests } = await setup(page);
  const panel = page.locator(".worker-hours");
  await expect(panel.getByText("Legacy shift")).toBeVisible();
  await panel.getByRole("button", { name: "Add hours", exact: true }).click();
  await panel.getByLabel("Start", { exact: true }).fill("2026-12-02T08:00");
  await panel.getByLabel("End", { exact: true }).fill("2026-12-02T12:00");
  await panel
    .getByRole("textbox", { name: "Notes", exact: true })
    .fill("New shift");
  await switchWorkspace(page, "Home");
  await switchWorkspace(page, /^Workers(?: Unsaved)?$/);
  await expect(
    panel.getByRole("textbox", { name: "Notes", exact: true }),
  ).toHaveValue("New shift");
  const feedbackDecision1 = answerConfirmation(page, 'accept');
  await panel.getByRole("button", { name: "Save", exact: true }).click();
  await feedbackDecision1;
  await expect(panel.getByText("New shift", { exact: true })).toBeVisible();
  expect(writes[0].body).toMatchObject({ workerId: "w1", breakMinutes: 0 });
  expect(writes[0].body).not.toHaveProperty("payRate");
  const original = panel
    .locator(".hours-record")
    .filter({ hasText: "Legacy shift" });
  await original.getByRole("button", { name: /^More actions:/ }).click();
  await page.getByRole("menuitem", { name: "Edit entry" }).click();
  await panel
    .getByRole("textbox", { name: "Notes", exact: true })
    .fill("Edited shift");
  const feedbackDecision2 = answerConfirmation(page, 'accept');
  await panel.getByRole("button", { name: "Save", exact: true }).click();
  await feedbackDecision2;
  await expect(panel.getByText("Edited shift", { exact: true })).toBeVisible();
  const feedbackDecision3 = answerConfirmation(page, 'accept');
  await panel
    .locator(".hours-record")
    .filter({ hasText: "Edited shift" })
    .getByRole("button", { name: /^More actions:/ })
    .click();
  await page.getByRole("menuitem", { name: "Delete entry" }).click();
  await feedbackDecision3;
  await expect(panel.getByText("Edited shift", { exact: true })).toHaveCount(0);
  await panel.getByRole("button", { name: "Edit advance" }).click();
  await panel.getByLabel("Advance", { exact: true }).fill("5");
  const feedbackDecision4 = answerConfirmation(page, 'accept');
  await panel.getByRole("button", { name: "Save", exact: true }).click();
  await expect.poll(() => writes.length).toBe(4);
  await feedbackDecision4;
  expect(writes[3].body).toEqual({ advanceAmount: 5, month: "2026-12" });
  if (!(await panel.locator(".hours-options").getAttribute("open"))) {
    if (
      !(await panel
        .locator(".hours-options")
        .evaluate((el) => (el as HTMLDetailsElement).open))
    )
      await panel.locator(".hours-options > summary").click();
  }
  await panel.locator("summary").filter({ hasText: "Reports" }).click();
  const download = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Excel", exact: true }).click();
  expect((await download).suggestedFilename()).toBe(
    "hours-w1-2026-12-excel.xlsx",
  );
  expect(
    requests.some(
      (p) =>
        p.includes("/export?") &&
        p.includes("workerId=w1") &&
        p.includes("month=2026-12") &&
        p.includes("from="),
    ),
  ).toBe(true);
  await panel.getByLabel("Show days without hours").check();
  await expect(panel.locator(".hours-entry-table tbody tr")).toHaveCount(31);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: info.outputPath("worker-hours.png") });
});
test("read-only users see hours but no writes or unauthorized reports", async ({
  page,
}) => {
  const { writes } = await setup(page, { readOnly: true });
  const panel = page.locator(".worker-hours");
  await expect(panel.getByText("Legacy shift")).toBeVisible();
  await expect(panel.getByRole("button", { name: "Add hours" })).toHaveCount(0);
  await expect(panel.getByRole("button", { name: "Edit entry" })).toHaveCount(
    0,
  );
  await expect(panel.locator(".hours-export")).toHaveCount(0);
  expect(writes).toEqual([]);
});
test("uncertain creates retain draft and block duplicate submission across tabs", async ({
  page,
}) => {
  const { writes } = await setup(page, { uncertain: true });
  const panel = page.locator(".worker-hours");
  await panel.getByRole("button", { name: "Add hours", exact: true }).click();
  await panel
    .getByRole("textbox", { name: "Notes", exact: true })
    .fill("Preserve me");
  const feedbackDecision5 = answerConfirmation(page, 'accept');
  await panel.getByRole("button", { name: "Save", exact: true }).click();
  await feedbackDecision5;
  await expect(panel.getByRole("status")).toContainText("Could not confirm");
  await switchWorkspace(page, "Home");
  await switchWorkspace(page, /^Workers(?: Unsaved)?$/);
  await expect(
    panel.getByRole("textbox", { name: "Notes", exact: true }),
  ).toHaveValue("Preserve me");
  await expect(
    panel.getByRole("button", { name: "Save", exact: true }),
  ).toBeDisabled();
  expect(writes).toHaveLength(1);
});

test("previews an Excel file before a scoped confirmed import", async ({
  page,
}) => {
  const { writes } = await setup(page);
  const panel = page.locator(".worker-hours");
  await panel.locator("summary").filter({ hasText: "Import Excel" }).click();
  await panel.getByLabel("Excel file").setInputFiles({
    name: "hours.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: Buffer.from("fixture"),
  });
  await expect(panel.getByText("Review the shift times")).toBeVisible();
  await expect(panel.getByText("Imported shift")).toBeVisible();
  expect(writes).toHaveLength(1);
  const feedbackDecision6 = answerConfirmation(page, 'accept');
  await panel
    .getByRole("button", { name: "Confirm import", exact: true })
    .click();
  await feedbackDecision6;
  await expect(panel.getByText("1 entries imported.")).toBeVisible();
  expect(writes[1].body).toMatchObject({ workerId: "w1", month: "2026-12" });
});

test("previews and downloads payroll and monthly calendar PDFs", async ({
  page,
}) => {
  const { requests } = await setup(page);
  const panel = page.locator(".worker-hours");
  if (!(await panel.locator(".hours-options").getAttribute("open"))) {
    if (
      !(await panel
        .locator(".hours-options")
        .evaluate((el) => (el as HTMLDetailsElement).open))
    )
      await panel.locator(".hours-options > summary").click();
  }
  await panel.locator("summary").filter({ hasText: "Reports" }).click();
  for (const name of ["Payroll PDF", "Monthly calendar PDF"]) {
    await panel.getByRole("button", { name, exact: true }).click();
    const pdf = panel.locator(".hexora-pdf");
    await expect(pdf.locator("canvas").first()).toBeVisible();
    const download = page.waitForEvent("download");
    if (
      !(await pdf
        .getByRole("link", { name: "Download PDF", exact: true })
        .isVisible())
    )
      await pdf.getByLabel("More PDF actions", { exact: true }).click();
    await pdf.getByRole("link", { name: "Download PDF", exact: true }).click();
    expect((await download).suggestedFilename()).toContain("hours-w1-2026-12");
    await panel.getByRole("button", { name: "Close PDF", exact: true }).click();
    await expect(pdf).toHaveCount(0);
  }
  expect(
    requests.some(
      (p) =>
        p.includes("/export/pdf/monthly-calendar?") &&
        p.includes("workerId=w1") &&
        p.includes("month=2026-12"),
    ),
  ).toBe(true);
});

for (const theme of ["light", "dark"]) {
  test(`year overview, month selection and empty-state entry in ${theme}`, async ({
    page,
    isMobile,
  }, info) => {
    const { requests, writes } = await setup(page);
    await page.evaluate(
      (value) => document.documentElement.setAttribute("data-theme", value),
      theme,
    );
    await page.locator(".hours-options > summary").click();
    const overview = page.locator(".worker-hours-overview");
    await expect
      .poll(() => requests.filter((p) => p.includes("/totals?")).length)
      .toBeGreaterThanOrEqual(12);
    if (isMobile)
      await overview
        .getByRole("combobox", { name: "Month", exact: true })
        .selectOption("2026-05");
    else {
      await expect(overview.locator(".hours-month-table tbody tr")).toHaveCount(
        12,
      );
      await overview.getByRole("button", { name: "May", exact: true }).click();
      await expect(
        overview.getByRole("button", { name: "May", exact: true }),
      ).toHaveAttribute("aria-current", "date");
    }
    await expect(
      overview.getByRole("heading", { name: "May 2026" }),
    ).toBeVisible();
    await expect(
      overview.getByText("No hours recorded for this month."),
    ).toBeVisible();
    await page.screenshot({
      path: info.outputPath(`hours-overview-${theme}.png`),
      fullPage: true,
    });
    await overview
      .getByRole("button", { name: "Record hours", exact: true })
      .click();
    await expect(overview.getByLabel("Start", { exact: true })).toHaveValue(
      "2026-05-01T08:00",
    );
    await overview
      .getByRole("textbox", { name: "Notes", exact: true })
      .fill("Retain May draft");
    await overview
      .getByRole("button", { name: "Next year", exact: true })
      .click();
    await expect(
      overview.getByRole("heading", { name: "May 2027" }),
    ).toBeVisible();
    await overview
      .getByRole("button", { name: "Previous year", exact: true })
      .click();
    await expect(
      overview.getByRole("textbox", { name: "Notes", exact: true }),
    ).toHaveValue("Retain May draft");
    for (const width of [320, 768]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await overview
      .getByRole("button", { name: "Back to workers", exact: true })
      .click();
    await expect(page.locator(".workers-directory")).toBeVisible();
    expect(writes).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

for (const theme of ["light", "dark"]) {
  test(`populated time rows show overnight, running and locked records in ${theme}`, async ({
    page,
  }, info) => {
    await setup(page, {
      entries: [
        {
          id: "overnight",
          workerId: "w1",
          startedAt: "2026-12-01T22:00:00Z",
          endedAt: "2026-12-02T06:00:00Z",
          breakMinutes: 30,
          notes: "Overnight shift",
        },
        {
          id: "locked",
          workerId: "w1",
          startedAt: "2026-12-02T08:00:00Z",
          endedAt: "2026-12-02T15:00:00Z",
          locked: true,
          notes: "Locked shift",
        },
        {
          id: "running",
          workerId: "w1",
          startedAt: "2026-12-03T08:00:00Z",
          notes: "Running shift",
        },
      ],
    });
    await page.evaluate(
      (value) => document.documentElement.setAttribute("data-theme", value),
      theme,
    );
    await page.locator(".hours-options > summary").click();
    const panel = page.locator(".worker-hours");
    const overnight = panel
      .locator(".hours-record")
      .filter({ hasText: "Overnight shift" });
    await expect(
      overnight.getByText("7 h 30 min", { exact: true }),
    ).toBeVisible();
    await expect(overnight.locator("time").last()).toContainText("Dec");
    await expect(
      panel
        .locator(".hours-record")
        .filter({ hasText: "Running shift" })
        .getByText("Running", { exact: true }),
    ).toBeVisible();
    await expect(panel.locator(".hours-records-footer")).toContainText(
      "3 entries",
    );
    await panel
      .locator(".hours-record")
      .filter({ hasText: "Locked shift" })
      .getByRole("button", { name: /^More actions:/ })
      .click();
    await expect(
      page.getByRole("menuitem", { name: "Edit entry", exact: true }),
    ).toBeDisabled();
    await page.keyboard.press("Escape");
    await page.screenshot({
      path: info.outputPath(`populated-hours-${theme}.png`),
      fullPage: true,
    });
    for (const width of [320, 768]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await panel
      .locator(".hours-records-footer")
      .getByRole("button", { name: "Record hours", exact: true })
      .click();
    await expect(panel.getByLabel("Start", { exact: true })).toBeVisible();
  });
}


test("month row hours, amounts and keyboard selection update the detail pane", async ({page, isMobile}) => {
  const {requests, writes} = await setup(page);
  const overview = page.locator('.worker-hours-overview');
  const reveal = async () => {
    if (isMobile) await overview.getByRole('button', {name:'View all 12 months'}).click();
  };
  const row = (name: string) => overview.locator('.hours-month-table tbody tr').filter({has:page.getByRole('button', {name, exact:true})});
  await reveal();
  await row('May').locator('td[data-numeric]').first().click();
  await expect(overview.getByRole('heading', {name:'May 2026'})).toBeVisible();
  await expect(overview.getByText('No hours recorded for this month.')).toBeVisible();
  await expect.poll(() => requests.some(path => path.includes('/time-entries?') && path.includes('month=2026-05'))).toBe(true);
  await reveal();
  await row('December').locator('td[data-numeric]').last().click();
  await expect(overview.getByRole('heading', {name:'December 2026'})).toBeVisible();
  await expect(overview.getByText('Legacy shift')).toBeVisible();
  await reveal();
  const june = overview.getByRole('button', {name:'June', exact:true});
  await june.focus();
  await june.press('Enter');
  await expect(overview.getByRole('heading', {name:'June 2026'})).toBeVisible();
  await reveal();
  await expect(june).toHaveAttribute('aria-current', 'date');
  await row('July').locator('td').first().click({position:{x:2,y:2}});
  await expect(overview.getByRole('heading', {name:'July 2026'})).toBeVisible();
  expect(writes).toHaveLength(0);
});
