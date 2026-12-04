import { answerConfirmation } from "./confirmation-test";
import { test, expect, type Page } from "@playwright/test";
async function setup(
  page: Page,
  readOnly = false,
  denied = false,
  locale = "en",
) {
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  const writes: string[] = [];
  const client = (id: string) => ({
    _id: id,
    groupId: "g1",
    name: id === "c1" ? "Garden One" : "Garden Two",
    isActive: true,
    billing: { legalName: "Garden Legal", taxId: "B123" },
    contact: { email: "garden@example.com" },
  });
  let contracts: unknown[] = [];
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url()),
      path = url.pathname,
      method = route.request().method();
    if (method !== "GET") writes.push(`${method} ${path}`);
    let data: unknown;
    if (path.endsWith("/auth/profile"))
      data = { _id: "u1", userName: "tester" };
    else if (path.endsWith("/users/me/preferences"))
      data = {
        locale,
        themeMode: locale === "es" ? "dark" : "light",
        navigationDisplayMode: "iconsOnly",
      };
    else if (path.endsWith("/groups/user/tester"))
      data = [
        { _id: "g1", name: "One" },
        { _id: "g2", name: "Two" },
      ];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: path.split("/")[3],
        currentUserRole: denied ? "member" : "owner",
        permissions: {
          canViewAllData: !denied,
          canManageBilling: !readOnly && !denied,
        },
      };
    else if (path === "/api/clients")
      data =
        url.searchParams.get("groupId") === "g2"
          ? []
          : url.searchParams.get("missingCurrentMonthInvoice") === "true"
            ? [client("c2")]
            : [client("c1"), client("c2")];
    else if (path === "/api/clients/c1" || path === "/api/clients/c2")
      data = client(path.split("/").pop()!);
    else if (path === "/api/invoices/group/g1")
      data = ["c1", "c2"].map((c, n) => ({
        _id: `i${n}`,
        groupId: "g1",
        clientId: c,
        clientName: "Same name",
        invoiceNumber: `INV-${n + 1}`,
        status: "issued",
        issueDate: "2026-12-01",
        isLinked: n === 0,
        linkedEntriesCount: n === 0 ? 2 : 0,
        total: 121,
        currency: "EUR",
      }));
    else if (path === "/api/receipts")
      data = [
        {
          _id: "r1",
          groupId: "g1",
          clientId: "c1",
          receiptNumber: "REC-1",
          status: "issued",
          total: 12,
          currency: "EUR",
        },
      ];
    else if (path === "/api/presupuestos/group/g1")
      data = [
        {
          _id: "q1",
          groupId: "g1",
          clientId: "c1",
          presupuestoNumber: "Q-1",
          status: "draft",
          total: 30,
          currency: "EUR",
        },
      ];
    else if (path.endsWith("/invoice-stats"))
      data = {
        clientId: path.split("/")[3],
        clientName: "Garden",
        months: [
          {
            month: "2026-12",
            issuedCount: 1,
            issuedTotal: 121,
            draftCount: 0,
            draftTotal: 0,
            voidCount: 0,
            voidTotal: 0,
          },
        ],
      };
    else if (path === "/api/clients/c1/contracts") {
      if (method === "POST") {
        expect(route.request().postData()).toContain("agreement.pdf");
        const c = {
          id: "k1",
          clientId: "c1",
          groupId: "g1",
          fileName: "agreement.pdf",
          title: "Annual agreement",
          status: "active",
          version: 1,
        };
        contracts = [c];
        data = c;
      } else data = contracts;
    } else if (path === "/api/clients/c1/contracts/k1" && method === "DELETE") {
      contracts = [];
      data = { ok: true, id: "k1" };
    } else return route.fulfill({ status: 404, json: {} });
    await route.fulfill({ json: data });
  });
  await page.goto("./invoiceClients");
  return { writes };
}
test("native client workspace isolates documents and retains selection across tabs", async ({
  page,
}) => {
  const { writes } = await setup(page);
  await expect(
    page.getByRole("heading", { name: "Invoices by client" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Garden One/ }).click();
  await expect(
    page.getByRole("button", { name: "INV-1", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "INV-2", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByText("Linked", { exact: true })).toBeVisible();
  const tabs = page.getByRole("group", { name: "Client documents" });
  await tabs.getByRole("button", { name: "Receipts", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "REC-1", exact: true }),
  ).toBeVisible();
  await tabs.getByRole("button", { name: "Quotations", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Q-1", exact: true }),
  ).toBeVisible();
  await tabs.getByRole("button", { name: "Statistics", exact: true }).click();
  await expect(page.getByText("2026-12", { exact: true })).toBeVisible();
  await page.getByLabel("Open tabs", { exact: true }).click();
  await page.locator(".history-popover").getByRole("button", { name: "Home", exact: true }).click();
  await page.getByLabel("Open tabs", { exact: true }).click();
  await page.locator(".history-popover").getByRole("button", { name: "Invoices by client", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Garden One", exact: true }),
  ).toBeVisible();
  await expect(
    tabs.getByRole("button", { name: "Statistics" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /Garden Two/ }).click();
  await tabs.getByRole("button", { name: "Invoices", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "INV-2", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "INV-1", exact: true }),
  ).toHaveCount(0);
  expect(writes).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath("client-invoices.png"),
  });
});
test("missing invoice filter is server-backed and create invoice preselects the client", async ({
  page,
}) => {
  await setup(page);
  await expect(page.getByLabel("No invoice this month", { exact: true }).or(page.getByRole("button", { name: "Filters", exact: true }))).toBeVisible();
  if (!await page.getByLabel("No invoice this month", { exact: true }).isVisible()) {
    await page.getByRole("button", { name: "Filters", exact: true }).click();
  }
  await page.getByLabel("No invoice this month", { exact: true }).check();
  const filters = page.getByRole("dialog", { name: "Filters", exact: true });
  if (await filters.isVisible()) await filters.getByRole("button", { name: "Close", exact: true }).first().click();
  await expect(page.getByRole("button", { name: /Garden One/ })).toHaveCount(0);
  await page.getByRole("button", { name: /Garden Two/ }).click();
  await page
    .getByRole("button", { name: "Create invoice", exact: true })
    .click();
  await expect(
    page.getByRole("combobox", { name: "Client", exact: true }),
  ).toHaveValue("c2");
});
test("contracts upload requires confirmation and saved file remains scoped", async ({
  page,
}) => {
  const { writes } = await setup(page);
  await page.getByRole("button", { name: /Garden One/ }).click();
  await page
    .getByRole("group", { name: "Client documents" })
    .getByRole("button", { name: "Contracts" })
    .click();
  await page.getByRole("button", { name: "Add contract", exact: true }).click();
  await page.getByLabel("PDF", { exact: true }).setInputFiles({
    name: "agreement.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4 fixture"),
  });
  await page.getByLabel("Title", { exact: true }).fill("Annual agreement");
  const confirmation8 = answerConfirmation(page, "dismiss");
  await page
    .getByRole("button", { name: "Review and save", exact: true })
    .click();
 await confirmation8;
  expect(writes).toEqual([]);
  const confirmation9 = answerConfirmation(page, "accept");
  await page
    .getByRole("button", { name: "Review and save", exact: true })
    .click();
 await confirmation9;
  await expect(
    page.getByText("Annual agreement", { exact: true }),
  ).toBeVisible();
  expect(writes).toEqual(["POST /api/clients/c1/contracts"]);
  const confirmation10 = answerConfirmation(page, "accept");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
 await confirmation10;
  await expect(page.getByText("Annual agreement", { exact: true })).toHaveCount(
    0,
  );
});
test("read-only and denied users never get document or contract write controls", async ({
  page,
}) => {
  const { writes } = await setup(page, true);
  await page.getByRole("button", { name: /Garden One/ }).click();
  await expect(
    page.getByRole("button", { name: "Create invoice", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("group", { name: "Client documents" })
    .getByRole("button", { name: "Contracts" })
    .click();
  await expect(
    page.getByRole("button", { name: "Add contract", exact: true }),
  ).toHaveCount(0);
  expect(writes).toEqual([]);
});
test("member direct route is denied before reading client documents", async ({
  page,
}) => {
  let calls = 0;
  page.on("request", (r) => {
    if (/\/api\/(clients|invoices)/.test(r.url())) calls++;
  });
  await setup(page, true, true);
  await expect(
    page.getByRole("heading", { name: "Invoices by client" }),
  ).toHaveCount(0);
  expect(calls).toBe(0);
});
test("failed contract saves retain the scoped draft and block blind retries", async ({
  page,
}) => {
  await setup(page);
  await page.getByRole("button", { name: /Garden One/ }).click();
  await page
    .getByRole("group", { name: "Client documents" })
    .getByRole("button", { name: "Contracts" })
    .click();
  await page.route("**/api/clients/c1/contracts", async (route) => {
    if (route.request().method() === "POST")
      return route.fulfill({ status: 500, json: {} });
    return route.fulfill({ json: [] });
  });
  await page.getByRole("button", { name: "Add contract", exact: true }).click();
  await page.getByLabel("PDF", { exact: true }).setInputFiles({
    name: "agreement.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4 fixture"),
  });
  await page.getByLabel("Title", { exact: true }).fill("Recoverable draft");
  const confirmation11 = answerConfirmation(page, "accept");
  await page
    .getByRole("button", { name: "Review and save", exact: true })
    .click();
 await confirmation11;
  await expect(page.getByRole("alert")).toContainText(
    "Save could not be confirmed",
  );
  await expect(
    page.getByRole("button", { name: "Review and save", exact: true }),
  ).toBeDisabled();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
    "Recoverable draft",
  );
  await page
    .getByRole("group", { name: "Client documents" })
    .getByRole("button", { name: "Invoices", exact: true })
    .click();
  await page
    .getByRole("group", { name: "Client documents" })
    .getByRole("button", { name: "Contracts" })
    .click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
    "Recoverable draft",
  );
});
test("business switch clears the selected client's documents", async ({
  page,
}) => {
  await setup(page);
  await page.getByRole("button", { name: /Garden One/ }).click();
  await expect(
    page.getByRole("button", { name: "INV-1", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Business", { exact: true }).selectOption("g2");
  await expect(
    page.getByRole("button", { name: "INV-1", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Garden One", exact: true }),
  ).toHaveCount(0);
});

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

test("contract PDFs use the shared viewer without forwarding credentials to storage", async ({
  page,
}) => {
  await setup(page);
  await page.route("**/api/clients/c1/contracts", (r) =>
    r.fulfill({
      json: [
        {
          id: "k1",
          groupId: "g1",
          clientId: "c1",
          fileName: "agreement.pdf",
          title: "Annual agreement",
        },
      ],
    }),
  );
  await page.route("**/api/clients/c1/contracts/k1/file", (r) =>
    r.fulfill({
      json: {
        url: "https://files.example.test/contract.pdf",
        fileName: "agreement.pdf",
      },
    }),
  );
  await page.route("https://files.example.test/contract.pdf", (r) => {
    expect(r.request().headers().authorization).toBeUndefined();
    return r.fulfill({ contentType: "application/pdf", body: fixturePdf() });
  });
  await page.getByRole("button", { name: /Garden One/ }).click();
  await page
    .getByRole("group", { name: "Client documents" })
    .getByRole("button", { name: "Contracts" })
    .click();
  await page.getByRole("button", { name: "View PDF", exact: true }).click();
  await expect(page.locator("canvas").first()).toBeVisible();
  await page.getByRole("button", { name: "Close PDF", exact: true }).click();
  await expect(page.locator("canvas")).toHaveCount(0);
});
test("Spanish dark workspace keeps client content within a narrow viewport", async ({
  page,
}) => {
  await setup(page, false, false, "es");
  await page.getByRole("button", { name: /Garden One/ }).click();
  await expect(
    page.getByRole("heading", { name: "Facturas por cliente", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Vinculada", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const addBounds = await page.getByRole("button", {name:"Añadir cliente", exact:true}).boundingBox();
  expect(addBounds!.x + addBounds!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.getByRole("group", {name:"Documentos del cliente"}).scrollIntoViewIfNeeded();
  await page.screenshot({
    path: test.info().outputPath("client-invoices-dark.png"),
  });
});
