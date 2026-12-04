import { answerConfirmation, autoConfirm, stopAutoConfirm } from './confirmation-test';
import { test, expect, type Page } from "@playwright/test";

const kinds = [
  {
    path: "invoices",
    editor: "createInvoice",
    field: "blocks",
    number: "invoiceNumber",
  },
  {
    path: "receipts",
    editor: "createReceipt",
    field: "lines",
    number: "receiptNumber",
  },
  {
    path: "presupuestos",
    editor: "createQuotation",
    field: "blocks",
    number: "presupuestoNumber",
  },
] as const;
test("invoice dates validate order, retain local due date and normalize currency", async ({
  page,
}, testInfo) => {
  const { writes } = await setup(page);
  await page.goto("./createInvoice");
  const editor = page.locator(".document-editor");
  await editor.getByLabel("Client", { exact: true }).selectOption("c1");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    editor.getByRole("heading", { name: "Dates & terms", exact: true }),
  ).toBeVisible();
  await expect(editor.getByLabel("Currency", { exact: true })).toHaveValue(
    "EUR",
  );
  await editor.getByLabel("Currency", { exact: true }).fill("usd");
  await expect(editor.getByLabel("Currency", { exact: true })).toHaveValue(
    "USD",
  );
  await editor.getByLabel("Date", { exact: true }).fill("2026-12-02");
  await editor.getByLabel("Due date", { exact: true }).fill("2026-12-01");
  await expect(editor.getByRole("alert")).toContainText("cannot be before");
  await expect(
    editor.getByRole("button", { name: "Continue", exact: true }),
  ).toBeDisabled();
  await editor.getByLabel("Due date", { exact: true }).fill("2026-12-20");
  await expect(
    editor.getByRole("button", { name: "Continue", exact: true }),
  ).toBeEnabled();
  await page.screenshot({
    path: testInfo.outputPath("invoice-dates.png"),
    fullPage: true,
  });
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByRole("button", { name: "Previous", exact: true }).click();
  await expect(editor.getByLabel("Due date", { exact: true })).toHaveValue(
    "2026-12-20",
  );
  expect(writes).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("invoice wizard scopes client history and supports keyboard navigation", async ({
  page,
}, testInfo) => {
  const { documents, writes, errors } = await setup(page);
  documents.set("invoices", {
    _id: "historic",
    groupId: "g1",
    clientId: "c1",
    status: "issued",
    issueDate: "2020-01-10",
    invoiceNumber: "HISTORY-01",
    total: 25,
    currency: "EUR",
  });
  await page.goto("./createInvoice");
  const editor = page.locator(".document-editor");
  await editor.getByLabel("Client", { exact: true }).selectOption("c1");
  await expect(editor.getByText("B12345678", { exact: false })).toBeVisible();
  await expect(
    editor.getByText("No issued invoices in this period."),
  ).toBeVisible();
  await editor
    .getByRole("button", { name: "View previous invoices", exact: true })
    .click();
  await expect(editor.getByText("HISTORY-01")).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("invoice-wizard.png"),
    fullPage: true,
  });
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    editor.getByRole("heading", { name: "Dates", exact: true }),
  ).toBeFocused();
  const today = await page.evaluate(() => {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  });
  await expect(editor.getByLabel("Date", { exact: true })).toHaveValue(today);
  await expect(
    editor.getByRole("button", { name: "Continue", exact: true }),
  ).toBeEnabled();
  expect(writes).toEqual([]);
  expect(errors).toEqual([]);
});
test("server validation failure retains editable draft and permits a corrected save", async ({
  page,
}) => {
  const { writes, errors } = await setup(page);
  let rejected = false;
  await page.route("**/api/receipts", async (route) => {
    if (!rejected && route.request().method() === "POST") {
      rejected = true;
      return route.fulfill({
        status: 400,
        json: { message: "Client is not enabled for receipts" },
      });
    }
    return route.fallback();
  });
  await page.goto("./createReceipt");
  const editor = page.locator(".document-editor");
  await editor.getByLabel("Client", { exact: true }).selectOption("c1");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(editor.getByRole("heading", { name: "Dates", exact: true })).toBeVisible();
  await editor.getByLabel("Date", { exact: true }).fill("");
  await expect(editor.getByRole("button", { name: "Continue", exact: true })).toBeDisabled();
  await editor.getByLabel("Date", { exact: true }).fill("2026-12-03");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByLabel("Description 1", { exact: true }).fill("Retain this draft");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  const feedbackDecision1 = answerConfirmation(page, 'accept');
  await editor
    .getByRole("button", { name: "Save draft", exact: true })
    .click();
  await feedbackDecision1;
  await expect(editor.getByRole("alert")).toContainText("Unable to save");
  await editor.getByRole("button", { name: "Previous", exact: true }).click();
  await expect(editor.getByLabel("Description 1", { exact: true })).toBeEnabled();
  await editor
    .getByLabel("Description 1", { exact: true })
    .fill("Corrected draft");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  const feedbackDecision2 = answerConfirmation(page, 'accept');
  await editor
    .getByRole("button", { name: "Save draft", exact: true })
    .click();
  await feedbackDecision2;
  await expect(
    editor.getByText("Document saved and verified on the server.", {
      exact: true,
    }),
  ).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(errors).toEqual([]);
});
for (const kind of ["receipt", "quotation"] as const) test(`Spanish ${kind} editor follows dark theme at 320 dp`, async ({ page }) => {
  const { errors } = await setup(page, true, false, "es");
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(kind === "quotation" ? "./createQuotation" : "./createReceipt");
  await page.locator(".document-editor").getByLabel("Cliente", { exact: true }).selectOption("c1");
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByLabel("Fecha", { exact: true }).fill("2026-12-03");
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(
    page
      .locator(".document-editor")
      .getByRole("button", { name: "Añadir línea", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Descripción 1", { exact: true }).fill("Mantenimiento");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
for (const kind of ["receipt", "quotation"] as const) test(`${kind} shared AI and JSON modes prepare drafts explicitly and retain proposals`, async ({ page }, info) => {
  const { writes, errors } = await setup(page);
  const path = kind === "receipt" ? "receipts" : "presupuestos";
  let requests = 0;
  let previews = 0;
  await page.route(`**/api/${path}/d1/lines/ai-preview`, async route => {
    previews++;
    const body = route.request().postDataJSON();
    expect(body[kind === "receipt" ? "draftLines" : "blocks"][0]).toMatchObject({ description: "Repair", unitPrice: 40 });
    if (kind === "receipt") expect(body.draftLines[0]).not.toHaveProperty("taxRate");
    await route.fulfill({ status: 503, json: { message: "Preview temporarily unavailable" } });
  });
  await page.route(`**/api/${path}/d1/lines/ai-chat`, async route => {
    requests++;
    const body = route.request().postDataJSON();
    expect(body).toHaveProperty("currentLines");
    expect(body).not.toHaveProperty("draftLines");
    expect(body.history).toEqual([]);
    await route.fulfill({ json: { reply: "Prepared repair lines for review.", draftLines: [{ description: "Repair", quantity: 2, unit: "unit", unitPrice: 40, taxRate: 21 }] } });
  });
  await page.goto(kind === "receipt" ? "./createReceipt" : "./createQuotation");
  const editor = page.locator(".document-editor");
  await editor.getByLabel("Client", { exact: true }).selectOption("c1");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByLabel("Date", { exact: true }).fill("2026-12-03");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  const modes = editor.getByRole("group", { name: "Editing mode" });
  await modes.getByRole("button", { name: "AI Chat", exact: true }).click();
  await expect(editor.getByRole("heading", { name: `What would you like to include in the ${kind}?` })).toBeVisible();
  const input = editor.getByRole("textbox", { name: `Describe the ${kind} you want to create…` });
  await input.fill("Add repair work");
  expect(writes).toHaveLength(0);
  await expect(editor.getByRole("button", { name: "Send message", exact: true })).toBeDisabled();
  const feedbackDecision3 = answerConfirmation(page, 'accept');
  await editor.getByRole("button", { name: "Prepare draft", exact: true }).click();
  await feedbackDecision3;
  await expect(input).toHaveValue("Add repair work");
  await expect(editor.getByRole("button", { name: "Prepare draft", exact: true })).toHaveCount(0);
  expect(writes).toHaveLength(1);
  expect(writes[0].body).toMatchObject({ status: "draft", [kind === "receipt" ? "lines" : "blocks"]: [] });
  await input.press("Enter");
  await expect(editor.getByText("Prepared repair lines for review.")).toBeVisible();
  expect(requests).toBe(1);
  expect(writes).toHaveLength(1);
  await editor.getByRole("button", { name: "PDF preview", exact: true }).click();
  await expect(editor.getByRole("alert")).toBeVisible();
  expect(previews).toBe(1);
  await page.route(`**/api/${path}/d1/lines/ai-chat`, async route => {
    const body = route.request().postData() || "";
    expect(body).toContain('name="file"; filename="repair.pdf"');
    expect(body).toContain('name="currentLines"');
    expect(body).not.toContain('name="image"');
    await route.fulfill({ status: 503, json: { message: "Temporary AI failure" } });
  });
  await input.fill("Check the attachment");
  await editor.locator('input[type="file"]').setInputFiles({ name: "repair.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-fixture") });
  await input.press("Enter");
  await expect(editor.getByRole("alert")).toContainText("AI service");
  await expect(input).toHaveValue("Check the attachment");
  await expect(editor.getByText("repair.pdf", { exact: true })).toBeVisible();
  await modes.getByRole("button", { name: "Manual", exact: true }).click();
  await modes.getByRole("button", { name: "AI Chat", exact: true }).click();
  await expect(editor.getByText("Prepared repair lines for review.")).toBeVisible();
  const feedbackDecision4 = answerConfirmation(page, 'accept');
  await editor.getByRole("button", { name: "Apply to editor", exact: true }).click();
  await feedbackDecision4;
  expect(writes).toHaveLength(1);
  await modes.getByRole("button", { name: "JSON", exact: true }).click();
  await expect(editor.getByRole("textbox", { name: "Document lines JSON", exact: true })).toHaveValue(/Repair/);
  await modes.getByRole("button", { name: "AI Chat", exact: true }).click();
  await page.screenshot({ path: info.outputPath(`${kind}-ai.png`), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

async function setup(
  page: Page,
  allowed = true,
  ambiguous = false,
  locale = "en",
) {
  const writes: {
    path: string;
    body: Record<string, unknown>;
    method: string;
  }[] = [];
  const documents = new Map<string, Record<string, unknown>>();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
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
    let data: unknown;
    if (path === "/auth/profile") data = { _id: "u1", userName: "tester" };
    else if (path === "/users/me/preferences")
      data = {
        locale,
        themeMode: locale === "es" ? "dark" : "light",
        navigationDisplayMode: "iconsOnly",
      };
    else if (path === "/groups/user/tester")
      data = [
        { _id: "g1", name: "One" },
        { _id: "g2", name: "Two" },
      ];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: path.split("/")[2],
        currentUserRole: allowed ? "owner" : "member",
        permissions: { canViewAllData: true, canManageBilling: allowed },
      };
    else if (path === "/clients/c1")
      data = {
        _id: "c1",
        groupId: "g1",
        name: "Client One",
        isActive: true,
        billing: { taxId: "B12345678" },
      };
    else if (path === "/clients")
      data = [
        {
          _id: "c1",
          groupId: url.searchParams.get("groupId"),
          name: "Client One",
          isActive: true,
        },
      ];
    else {
      const kind = kinds.find((k) => path.startsWith(`/${k.path}`));
      if (!kind)
        return route.fulfill({
          status: 404,
          json: { message: "Unexpected fixture endpoint" },
        });
      const parts = path.split("/").filter(Boolean);
      if (method !== "GET") {
        const body = route.request().postDataJSON() || {};
        writes.push({ path, body, method });
        if (ambiguous)
          return route.fulfill({
            status: 500,
            json: { message: "Simulated ambiguous failure" },
          });
        const old = documents.get(kind.path) || {};
        if (parts.length === 1)
          data = {
            ...body,
            _id: "d1",
            currency: "EUR",
            clientName: "Client One",
            status: "draft",
            total: kind.path === "receipts" ? 120 : 145.2,
            totals: {
              subtotal: 120,
              taxTotal: kind.path === "receipts" ? 0 : 25.2,
              total: kind.path === "receipts" ? 120 : 145.2,
            },
          };
        else if (parts.at(-1) === "issue")
          data = { ...old, status: "issued", [kind.number]: "001-26" };
        else data = { ...old, ...body };
        documents.set(kind.path, data as Record<string, unknown>);
      } else if (parts.length === 1 || parts[1] === "group")
        data = documents.has(kind.path) ? [documents.get(kind.path)] : [];
      else data = documents.get(kind.path);
    }
    await route.fulfill({ json: data });
  });
  return { writes, documents, errors };
}

for (const kind of kinds)
  test(`${kind.path}: create, retain draft, add/remove, save, issue and audited edit`, async ({
    page,
  }) => {
    const { writes, errors } = await setup(page);
    await page.goto(`./${kind.editor}`);
    const editor = page.locator(".document-editor");
    await editor.getByLabel("Client", { exact: true }).selectOption("c1");
    if (kind.path !== "receipts") {
      await editor
        .getByRole("button", { name: "Continue", exact: true })
        .click();
      await editor.getByLabel("Date", { exact: true }).fill("2026-12-02");
      await editor
        .getByLabel("Document note", { exact: true })
        .fill("Invoice-wide note");
      await editor
        .getByRole("button", { name: "Continue", exact: true })
        .click();
    }
    if (kind.path === "receipts") {
      await editor.getByRole("button", { name: "Continue", exact: true }).click();
      await editor.getByLabel("Date", { exact: true }).fill("2026-12-02");
      await editor.getByLabel("Document note", { exact: true }).fill("Invoice-wide note");
      await editor.getByRole("button", { name: "Continue", exact: true }).click();
    }
    await editor.getByLabel("Description 1", { exact: true }).fill("Maintenance");
    if (kind.path !== "receipts")
      if (await editor.getByLabel("Unit price 1", {exact:true}).isHidden()) await editor.getByRole("button", {name:"Edit 1",exact:true}).click();
    await editor.getByLabel("Unit price 1", { exact: true }).fill("60");
    await editor.getByLabel("Quantity 1", { exact: true }).fill("2");
    await editor.getByRole("button", { name: "Add line", exact: true }).click();
    if (kind.path !== "receipts") await editor.getByLabel("Concept actions 2", { exact: true }).click();
    const feedbackDecision5 = answerConfirmation(page, 'accept');
    await editor
      .getByRole("button", { name: /^Remove line(?: \d+)?$/ })
      .last()
      .click();
    await feedbackDecision5;
  await expect(
      kind.path !== "receipts" ? editor.locator(".invoice-line-card") : editor.getByRole("button", { name: /^Remove line(?: \d+)?$/ }),
    ).toHaveCount(1);
    await page.getByRole("tab", { name: "Home", exact: true }).click();
    await page.locator(`[id="workspace-tab-${kind.editor}"]`).click();
    if (kind.path !== "receipts") {
      await expect(
        editor.getByLabel("Description 1", { exact: true }),
      ).toHaveValue("Maintenance");
      await editor
        .getByRole("button", { name: "Continue", exact: true })
        .click();
      await expect(
        editor.getByText("Invoice-wide note", { exact: true }),
      ).toBeVisible();
    }
    if (kind.path === "receipts") await editor.getByRole("button", { name: "Continue", exact: true }).click();
    const feedbackDecision6 = answerConfirmation(page, 'dismiss');
    await editor
      .getByRole("button", { name: "Save draft", exact: true })
      .click();
    await feedbackDecision6;
  expect(writes).toHaveLength(0);
    const feedbackDecision7 = answerConfirmation(page, 'accept');
    await editor
      .getByRole("button", { name: "Save draft", exact: true })
      .click();
    await feedbackDecision7;
  await expect(
      editor.getByText("Document saved and verified on the server.", {
        exact: true,
      }),
    ).toBeVisible();
    expect(writes).toHaveLength(1);
    expect(writes[0].body.status).toBe("draft");
    expect(writes[0].body.groupId).toBe("g1");
    expect(writes[0].body).not.toHaveProperty("totals");
    expect(writes[0].body[kind.field]).toHaveLength(1);
    await expect(
      editor.getByRole("button", { name: "Save draft", exact: true }),
    ).toBeDisabled();
    const feedbackDecision8 = answerConfirmation(page, 'accept');
    await editor
      .getByRole("button", { name: "Issue document", exact: true })
      .click();
    await feedbackDecision8;
  await expect(editor.getByRole("heading", { level: 1 })).toContainText(
      "001-26",
    );
    if (kind.path === "invoices") {
      await page.route("**/api/invoices/d1/lines/ai-chat", route => route.fulfill({ json: {
        reply: "Issued invoice correction proposed", draftLines: [{ description: "AI corrected maintenance", quantity: 2, unitPrice: 65, taxRate: 21 }], invoiceNote: "Corrected note", requiresSingleInvoice: false,
      } }));
      await editor.getByRole("button", { name: "AI Chat", exact: true }).click();
      await editor.getByLabel("Message for the invoice assistant", { exact: true }).fill("Correct the maintenance price");
      await editor.getByRole("button", { name: "Send message", exact: true }).click();
      await expect(editor.getByText("Issued invoice correction proposed", { exact: true })).toBeVisible();
      expect(writes).toHaveLength(2);
      const feedbackDecision10 = answerConfirmation(page, 'accept');
      await editor.getByRole("button", { name: "Apply to editor", exact: true }).click();
      await feedbackDecision10;
  expect(writes).toHaveLength(2);
      await expect(editor.getByRole("button", { name: "Continue", exact: true })).toBeDisabled();
      await editor.getByRole("button", { name: "Manual", exact: true }).click();
      if (await editor.getByLabel("Description 1", { exact: true }).isHidden()) await editor.getByRole("button", { name: "Edit 1", exact: true }).click();
      await expect(editor.getByLabel("Unit price 1", { exact: true })).toHaveValue("65");
    }
    if (kind.path === "presupuestos" && await editor.getByLabel("Description 1", { exact: true }).isHidden()) await editor.getByRole("button", { name: "Edit 1", exact: true }).click();
    await editor
      .getByLabel("Description 1", { exact: true })
      .fill("Updated maintenance");
    await expect(
      editor.getByRole("button", { name: "Continue", exact: true }),
    ).toBeDisabled();
    await editor
      .getByLabel("Reason for change", { exact: true })
      .fill("Customer requested correction");
    await editor.getByRole("button", { name: "Continue", exact: true }).click();
    const feedbackDecision9 = answerConfirmation(page, 'accept');
    await editor
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await feedbackDecision9;
  await expect(
      editor.getByText("Document saved and verified on the server.", {
        exact: true,
      }),
    ).toBeVisible();
    expect(writes.at(-1)?.path).toBe(
      `/${kind.path}/d1${kind.path === "receipts" ? "" : "/issued"}`,
    );
    expect(writes.at(-1)?.body.reason).toBe("Customer requested correction");
    expect(writes).toHaveLength(3);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(errors).toEqual([]);
  });

test("denies creation without billing permission and sends no document requests", async ({
  page,
}) => {
  const { writes, errors } = await setup(page, false);
  const reads: string[] = [];
  page.on("request", (r) => {
    if (/\/api\/(invoices|receipts|presupuestos|clients)/.test(r.url()))
      reads.push(r.url());
  });
  for (const kind of kinds) {
    await page.goto(`./${kind.editor}`);
    await expect(page.locator(".document-editor")).toHaveCount(0);
    await expect(page.getByRole("tabpanel")).toContainText(
      /access|permission/i,
    );
  }
  expect(writes).toEqual([]);
  expect(reads).toEqual([]);
  expect(errors).toEqual([]);
});

test("ambiguous create failure locks resubmission and retains user text", async ({
  page,
}) => {
  const { writes, errors } = await setup(page, true, true);
  await page.goto("./createReceipt");
  const editor = page.locator(".document-editor");
  await editor.getByLabel("Client", { exact: true }).selectOption("c1");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByLabel("Description 1", { exact: true }).fill("Keep this text");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  const feedbackDecision11 = answerConfirmation(page, 'accept');
  await editor
    .getByRole("button", { name: "Save draft", exact: true })
    .click();
  await feedbackDecision11;
  await expect(editor.getByRole("alert")).toContainText(
    "Do not repeat creation",
  );
  await expect(
    editor.getByRole("button", { name: "Save draft", exact: true }),
  ).toBeDisabled();
  await expect(editor.getByText("Keep this text", { exact: true })).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(errors).toEqual([]);
});

test("receipt list opens existing editor and rejects stale revisions", async ({
  page,
}) => {
  const { documents, writes, errors } = await setup(page);
  documents.set("receipts", {
    _id: "r1",
    groupId: "g1",
    clientId: "c1",
    clientName: "Client One",
    status: "draft",
    receiptNumber: "R01",
    currency: "EUR",
    total: 100,
    lines: [
      {
        description: "Original",
        quantity: 1,
        unitPrice: 100,
        unit: "unit",
        lineTotal: 100,
      },
    ],
  });
  await page.goto("./receipts");
  await page.getByRole("button", { name: /R01 Client One/ }).click();
  await page
    .getByRole("button", { name: "Edit document", exact: true })
    .click();
  const editor = page.locator(".document-editor");
  await editor
    .getByLabel("Description 1", { exact: true })
    .fill("Local change");
  documents.set("receipts", {
    ...documents.get("receipts")!,
    notes: "Another user's update",
  });
  await editor.getByRole("button", {name:"Continue",exact:true}).click();
  await editor
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(editor.getByRole("alert")).toContainText(
    "changed on the server",
  );
  expect(writes).toHaveLength(0);
  expect(errors).toEqual([]);
});

test("unsaved drafts guard business switching and fit a narrow dark layout", async ({
  page,
}) => {
  const { writes, errors } = await setup(page);
  await page.goto("./createInvoice");
  const editor = page.locator(".document-editor");
  await expect(
    editor.getByRole("button", { name: "Continue", exact: true }),
  ).toBeDisabled();
  await editor.getByLabel("Client", { exact: true }).selectOption("c1");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByLabel("Date", { exact: true }).fill("2026-12-02");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor
    .getByLabel("Description 1", { exact: true })
    .fill("Unsaved work");
  const feedbackDecision13 = answerConfirmation(page, 'dismiss');
  await page.getByLabel("Business", { exact: true }).selectOption("g2");
  await feedbackDecision13;
  await expect(page.getByLabel("Business", { exact: true })).toHaveValue("g1");
  await expect(editor.getByLabel("Description 1", { exact: true })).toHaveValue(
    "Unsaved work",
  );
  const feedbackDecision14 = answerConfirmation(page, 'accept');
  await page.getByLabel("Business", { exact: true }).selectOption("g2");
  await feedbackDecision14;
  await expect(page.getByLabel("Business", { exact: true })).toHaveValue("g2");
  // The new business starts with an independent, empty editor.
  await page.goto("./createInvoice");
  await expect(editor.getByLabel("Client", { exact: true })).toHaveValue("");
  await page.setViewportSize({ width: 320, height: 800 });
  await page.evaluate(() => {
    document.documentElement.dataset.theme = "dark";
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(writes).toEqual([]);
  expect(errors).toEqual([]);
});

test("invoice step three has compact lines, reorder controls and reviewed draft saving", async ({
  page,
}, info) => {
  const { writes, errors } = await setup(page);
  await page.goto("./createInvoice");
  const editor = page.locator(".document-editor");
  await editor.getByLabel("Client", { exact: true }).selectOption("c1");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByLabel("Date", { exact: true }).fill("2026-12-02");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(editor.locator(".invoice-line-toolbar")).toBeVisible();
  await expect(
    editor.getByRole("button", { name: "Save draft", exact: true }),
  ).toBeDisabled();
  await expect(editor.getByLabel("Unit price 1", { exact: true })).toBeVisible();
  await editor.getByLabel("Description 1", { exact: true }).fill("Cleaning");
  if (await editor.getByLabel("Unit price 1", {exact:true}).isHidden()) await editor.getByRole("button", {name:"Edit 1",exact:true}).click();
  await editor.getByLabel("Unit price 1", { exact: true }).fill("60");
  if (await editor.getByLabel("Unit price 1", {exact:true}).isHidden()) await editor.getByRole("button", {name:"Edit 1",exact:true}).click();
  await editor.getByRole("button", { name: "Item", exact: true }).click();
  await editor.getByLabel("Description 2", { exact: true }).fill("Materials");
  await editor.getByLabel("Property / unit 2", { exact: true }).fill("B30");
  await editor
    .getByLabel("Work concept 2", { exact: true })
    .fill("Shower wheel replacement");
  await editor.getByLabel("Service date 2", { exact: true }).fill("2026-12-02");
  await editor.getByLabel("Concept actions 2", {exact:true}).click();
  await editor.getByRole("button", { name: "Move up", exact: true }).click();
  await expect(editor.getByLabel("Description 1", { exact: true })).toHaveValue(
    "Materials",
  );
  await editor.getByRole("button", { name: "Note", exact: true }).click();
  await editor
    .getByLabel("Document note", { exact: true })
    .fill("Keep the gate closed");
  await editor.getByRole("button", { name: "Checklist", exact: true }).click();
  await editor
    .getByLabel("Checklist title 3", { exact: true })
    .fill("Inspection");
  await editor.getByLabel("Task 3.1", { exact: true }).fill("Verify sliding");
  await editor.getByLabel("Completed 3.1", { exact: true }).check();
  await page.screenshot({
    path: info.outputPath("invoice-lines-light.png"),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.evaluate(() => {
    document.documentElement.dataset.theme = "dark";
  });
  await page.screenshot({
    path: info.outputPath("invoice-lines-dark.png"),
    fullPage: true,
  });
  const feedbackDecision15 = answerConfirmation(page, 'accept');
  await editor.getByRole("button", { name: "Save draft", exact: true }).click();
  await feedbackDecision15;
  await expect(
    editor.getByText("Document saved and verified on the server.", {
      exact: true,
    }),
  ).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(writes[0].body.blocks).toMatchObject([
    {
      description: "Materials",
      conceptTitle: "B30",
      conceptItems: ["Shower wheel replacement"],
      serviceDate: "2026-12-02",
    },
    { description: "Cleaning", unitPrice: 60 },
    {
      type: "checklist",
      title: "Inspection",
      items: [{ text: "Verify sliding", checked: true }],
    },
  ]);
  expect(writes[0].body.notes).toBe("Keep the gate closed");
  expect(writes[0].body).not.toHaveProperty("totals");
  expect(errors).toEqual([]);
});

test("invoice groups inherit metadata, preserve overrides and round-trip with reviewed AI proposals", async ({
  page,
}, info) => {
  const { writes, errors } = await setup(page);
  let requests = 0;
  await page.route("**/api/invoices/d1/lines/ai-chat", async (route) => {
    requests++;
    if (requests === 1)
      return route.fulfill({ status: 500, json: { message: "Try again" } });
    const body = route.request().postData()!;
    expect(body).toContain('filename="reference.pdf"');
    expect(body).toContain('name="groupingMode"');
    const raw = body.match(/name="draftLines"\r\n\r\n([^\r]+)/)![1];
    const draftLines = JSON.parse(raw);
    await route.fulfill({
      json: {
        reply: "Updated the repair price.",
        draftLines: draftLines.map((l: object) => ({ ...l, unitPrice: 90 })),
        invoiceNote: "AI note",
      },
    });
  });
  let previews = 0;
  await page.route("**/api/invoices/d1/lines/ai-preview", (route) => {
    previews++;
    const body = route.request().postDataJSON();
    expect(body.groupingMode).toBe("explicit");
    expect(body.organizationBlocks[1].unitPrice).toBe(90);
    expect(body.organizationBlocks[1].parentGroupId).toBeTruthy();
    return route.fulfill({
      contentType: "application/pdf",
      body: "%PDF-1.4\n%%EOF",
    });
  });
  await page.goto("./createInvoice");
  const editor = page.locator(".document-editor");
  await editor.getByLabel("Client", { exact: true }).selectOption("c1");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByLabel("Description 1", { exact: true }).fill("Repair");
  await editor
    .getByRole("button", { name: "New group", exact: true })
    .first()
    .click();
  await editor
    .getByLabel("Group name or value", { exact: true })
    .fill("2026-12-02");
  await editor
    .locator(".invoice-group-form")
    .getByRole("button", { name: "Save", exact: true })
    .click();
  const groupId = await editor
    .getByLabel("Group 1", { exact: true })
    .locator("option")
    .last()
    .getAttribute("value");
  await editor.getByLabel("Group 1", { exact: true }).selectOption(groupId!);
  await expect(
    editor.getByLabel("Service date 2", { exact: true }),
  ).toHaveValue("2026-12-02");
  await editor.getByLabel("Service date 2", { exact: true }).fill("2026-12-10");
  await editor.getByRole("button", { name: "Edit group", exact: true }).click();
  await editor
    .getByLabel("Group name or value", { exact: true })
    .fill("2026-12-03");
  const feedbackDecision16 = answerConfirmation(page, 'accept');
  await editor
    .locator(".invoice-group-form")
    .getByRole("button", { name: "Save", exact: true })
    .click();
  await feedbackDecision16;
  await expect(
    editor.getByLabel("Service date 2", { exact: true }),
  ).toHaveValue("2026-12-10");
  const feedbackDecision17 = answerConfirmation(page, 'accept');
  await editor.getByRole("button", { name: "Save draft", exact: true }).click();
  await feedbackDecision17;
  expect(writes).toHaveLength(1);
  expect(writes[0].body.grouping).toEqual({ mode: "explicit" });
  await editor.getByRole("button", { name: "Previous", exact: true }).click();
  await editor.getByRole("button", { name: "AI Chat", exact: true }).click();
  const input = editor.getByLabel("Message for the invoice assistant", {
    exact: true,
  });
  await editor
    .locator('input[type="file"][aria-label="Attach image or PDF"]')
    .setInputFiles({
      name: "reference.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n%%EOF"),
    });
  await input.fill("Change the price to 90");
  await input.press("Enter");
  await expect(editor.getByRole("alert")).toContainText(
    "retained",
  );
  await expect(input).toHaveValue("Change the price to 90");
  await input.press("Enter");
  await expect(
    editor.getByText("Proposal awaiting review", { exact: true }),
  ).toBeVisible();
  await editor
    .getByRole("button", { name: "PDF preview", exact: true })
    .click();
  await expect(
    editor.locator(".hexora-pdf a[download]").first(),
  ).toHaveAttribute("href", /^blob:/);
  expect(previews).toBe(1);
  expect(writes).toHaveLength(1);
  await editor.getByRole("button", { name: "Manual", exact: true }).click();
  await editor.getByRole("button", { name: "AI Chat", exact: true }).click();
  await expect(
    editor.getByText("Updated the repair price.", { exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: info.outputPath("invoice-group-ai-light.png"),
    fullPage: true,
  });
  await page.evaluate(() => {
    document.documentElement.dataset.theme = "dark";
  });
  await page.screenshot({
    path: info.outputPath("invoice-group-ai-dark.png"),
    fullPage: true,
  });
  const feedbackDecision18 = answerConfirmation(page, 'accept');
  await editor
    .getByRole("button", { name: "Apply to editor", exact: true })
    .click();
  await feedbackDecision18;
  await expect(
    editor.getByText("Applied to the editor; not yet saved."),
  ).toBeVisible();
  expect(writes).toHaveLength(1);
  await editor.getByRole("button", { name: "Manual", exact: true }).click();
  await expect(
    editor.getByLabel("Service date 2", { exact: true }),
  ).toHaveValue("2026-12-10");
  if (await editor.getByLabel("Unit price 2", {exact:true}).isHidden()) await editor.getByRole("button", {name:"Edit 2",exact:true}).click();
  await expect(editor.getByLabel("Unit price 2", { exact: true })).toHaveValue(
    "90",
  );
  const feedbackDecision19 = answerConfirmation(page, 'accept');
  await editor.getByRole("button", { name: "Save draft", exact: true }).click();
  await feedbackDecision19;
  await expect(
    editor.getByText("Document saved and verified on the server.", {
      exact: true,
    }),
  ).toBeVisible();
  expect(writes).toHaveLength(2);
  expect((writes[1].body.blocks as Record<string, unknown>[])[1]).toMatchObject(
    { parentGroupId: groupId, unitPrice: 90, serviceDate: "2026-12-10" },
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("invoice AI welcome, attachments and failed requests preserve the draft", async ({ page }, info) => {
  const { writes } = await setup(page);
  await page.route("**/api/invoices/lines/ai-chat", (route) => route.fulfill({ status: 422, json: { message: "Please specify the work" } }));
  await page.goto("./createInvoice");
  const editor = page.locator(".document-editor");
  await editor.getByLabel("Client", { exact: true }).selectOption("c1");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByRole("button", { name: "AI Chat", exact: true }).click();
  await expect(editor.getByText("What would you like to include in the invoice?", { exact: true })).toBeVisible();
  const input = editor.getByLabel("Message for the invoice assistant", { exact: true });
  await editor.getByRole("button", { name: "Add these jobs and prices", exact: true }).click();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("Add these jobs and prices");
  await input.press("Shift+Enter");
  await input.pressSequentially("Repair 50 EUR");
  await editor.getByRole("button", { name: "Invoice assistant help", exact: true }).click();
  await expect(editor.getByText("PNG, JPEG, WebP or PDF · Maximum 10 MB")).toBeVisible();
  await page.screenshot({ path: info.outputPath("invoice-ai-welcome.png") });
  const composer = editor.locator(".invoice-ai-composer");
  await expect(composer.getByRole("button", { name: "Save draft", exact: true })).toHaveCount(0);
  expect(writes).toHaveLength(0);
  await expect(composer.getByRole("button", { name: "Send message", exact: true })).toBeEnabled();
  await input.fill("Extract repairs");
  await editor.locator('input[type="file"]').setInputFiles({ name: "repair.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-fixture") });
  await expect(editor.getByText("repair.pdf", { exact: true })).toBeVisible();
  await editor.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(editor.getByRole("alert")).toContainText("input is retained");
  await expect(editor.getByRole("alert")).toContainText("request could not be processed");
  await expect(input).toHaveValue("Extract repairs");
  await expect(editor.getByText("repair.pdf", { exact: true })).toBeVisible();
  expect(writes).toHaveLength(0);
  await editor.getByRole("button", { name: "Manual", exact: true }).click();
  await editor.getByRole("button", { name: "AI Chat", exact: true }).click();
  await expect(input).toHaveValue("Extract repairs");
});

test("unsaved invoice AI sends scope, retains proposals on error and creates only reviewed lines on Save", async ({ page }) => {
  const { writes } = await setup(page);
  const requests: string[] = [];
  await page.route("**/api/invoices/lines/ai-chat", async route => {
    requests.push(route.request().postData() || "");
    if (requests.length > 1) return route.fulfill({ status: 422, json: { message: "Please provide a clearer description" } });
    await route.fulfill({ json: { reply: "Garden work proposed", draftLines: [{ description: "Garden maintenance", quantity: 1, unitPrice: 400, taxRate: 21, sourceText: null, draftId: null, unit: null, unitLabel: null, conceptTitle: null, conceptItems: [], serviceDate: null, needsPrice: false }], invoiceNote: "Review this work", requiresSingleInvoice: false } });
  });
  await page.goto("./createInvoice");
  const editor = page.locator(".document-editor");
  await expect(editor.getByRole("status")).toContainText("Select a client");
  await expect(editor.getByRole("button", { name: "Continue", exact: true })).toBeDisabled();
  expect(requests).toHaveLength(0);
  await editor.getByLabel("Client", { exact: true }).selectOption("c1");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByRole("group", { name: "Editing mode" }).getByRole("button", { name: "AI Chat", exact: true }).click();
  const input = editor.getByLabel("Message for the invoice assistant", { exact: true });
  await editor.locator('input[type="file"]').setInputFiles({ name: "work.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-fixture") });
  await editor.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(editor.locator('.invoice-ai-proposal')).toBeVisible();
  await expect(editor.getByText("Garden work proposed", { exact: true })).toBeVisible();
  await expect(editor.locator('.invoice-ai-proposal .review-financial')).toContainText('€484.00');
  await expect(editor.locator('.invoice-ai-proposed-line')).toHaveCount(1);
  await expect(editor.getByRole('button', {name:'PDF preview',exact:true})).toHaveCount(0);
  await page.screenshot({path:test.info().outputPath('invoice-ai-proposal.png')});

  for (const [field, value] of [["groupId", "g1"], ["clientId", "c1"], ["currency", "EUR"]])
    expect(requests[0]).toContain(`name="${field}"\r\n\r\n${value}`);
  expect(requests[0]).toContain('filename="work.pdf"');
  expect(writes).toHaveLength(0);
  await input.fill("Change the work");
  await input.press("Enter");
  await expect(editor.getByRole("alert")).toContainText("request could not be processed");
  await expect(input).toHaveValue("Change the work");
  await expect(editor.getByText("Garden work proposed", { exact: true })).toBeVisible();
  expect(requests[1]).toContain("Garden maintenance");
  const feedbackDecision20 = answerConfirmation(page, 'accept');
  await editor.getByRole("button", { name: "Apply to editor", exact: true }).click();
  await feedbackDecision20;
  expect(writes).toHaveLength(0);
  await editor.getByRole("button", { name: "Edit lines", exact: true }).click();
  await expect(editor.getByRole("group", { name: "Editing mode" }).getByRole("button", { name: "Manual", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(editor.getByLabel("Unit price 1", { exact: true })).toHaveValue("400");
  await editor.getByLabel("Description 1", { exact: true }).fill("Reviewed garden maintenance");
  await editor.getByLabel("Unit price 1", { exact: true }).fill("450");
  await editor.getByRole("group", { name: "Editing mode" }).getByRole("button", { name: "AI Chat", exact: true }).click();
  await expect(editor.getByText("Garden work proposed", { exact: true })).toBeVisible();
  await editor.getByRole("button", { name: "Edit lines", exact: true }).click();
  await expect(editor.getByLabel("Description 1", { exact: true })).toHaveValue("Reviewed garden maintenance");
  await expect(editor.getByLabel("Unit price 1", { exact: true })).toHaveValue("450");
  expect(writes).toHaveLength(0);
  const feedbackDecision21 = answerConfirmation(page, 'accept');
  await editor.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect.poll(() => writes.length).toBe(1);
  await feedbackDecision21;
  expect(writes[0].body.clientId).toBe("c1");
  expect(writes[0].body.blocks).toEqual(expect.arrayContaining([expect.objectContaining({ description: "Reviewed garden maintenance", unitPrice: 450 })]));
  let savedRequests = 0;
  await page.route("**/api/invoices/d1/lines/ai-chat", async route => { savedRequests++; await route.fulfill({ json: { reply: "Saved invoice proposal", draftLines: [{ description: "Reviewed garden maintenance", quantity: 1, unitPrice: 450, taxRate: 21, sourceText: null }], invoiceNote: null, requiresSingleInvoice: false } }); });
  await editor.getByRole("button", { name: "Previous", exact: true }).click();
  await editor.getByRole("group", { name: "Editing mode" }).getByRole("button", { name: "AI Chat", exact: true }).click();
  await input.fill("Review saved invoice");
  await input.press("Enter");
  await expect(editor.getByText("Saved invoice proposal", { exact: true })).toBeVisible();
  expect(savedRequests).toBe(1);
  expect(writes).toHaveLength(1);
});

test("invoice AI generates unsaved proposals and blocks stale proposals", async ({
  page,
}) => {
  const { writes } = await setup(page);
  await page.route("**/api/invoices/lines/ai-chat", (route) =>
    route.fulfill({
      json: {
        reply: "Repair proposed",
        draftLines: [
          { description: "Repair", quantity: 1, unitPrice: 50, taxRate: 21 },
        ],
      },
    }),
  );
  await page.goto("./createInvoice");
  const editor = page.locator(".document-editor");
  await editor.getByLabel("Client", { exact: true }).selectOption("c1");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByRole("group", { name: "Editing mode" }).getByRole("button", { name: "AI Chat", exact: true }).click();
  const input = editor.getByLabel("Message for the invoice assistant", {
    exact: true,
  });
  await input.fill("Add a repair");
  await input.press("Enter");
  await expect(
    editor.getByRole("button", { name: "Apply to editor", exact: true }),
  ).toBeEnabled();
  await editor.getByRole("group", { name: "Editing mode" }).getByRole("button", { name: "Manual", exact: true }).click();
  await editor.getByRole("button", { name: "Item", exact: true }).click();
  await editor
    .getByLabel("Description 1", { exact: true })
    .fill("Manual repair");
  await editor.getByRole("group", { name: "Editing mode" }).getByRole("button", { name: "AI Chat", exact: true }).click();
  await expect(
    editor.getByRole("button", { name: "Apply to editor", exact: true }),
  ).toBeDisabled();
  await expect(
    editor.getByText(
      "The invoice has changed. Generate another proposal to preserve your edits.",
    ),
  ).toBeVisible();
  expect(writes).toHaveLength(0);
});

for (const language of ["en", "es"] as const)
  test(`invoice action information supports hover, focus and touch guide in ${language}`, async ({
    page,
  }, info) => {
    const { writes } = await setup(page, true, false, language);
    const es = language === "es";
    await page.route(
      "**/api/invoices/manual-editor/capabilities?**",
      (route) => {
        const url = new URL(route.request().url());
        expect(url.searchParams.get("groupId")).toBe("g1");
        expect(url.searchParams.get("lang")).toBe(language);
        return route.fulfill({
          json: {
            invoiceEditor: {
              scope: { groupId: "g1" },
              blockTypes: [
                {
                  id: "item",
                  description: {
                    en: "Billable line from the existing editor.",
                    es: "Línea facturable del editor actual.",
                  },
                  tooltip: {
                    en: "Enter quantity and unit price.",
                    es: "Introduce cantidad y precio unitario.",
                  },
                  example: {
                    en: "Garden maintenance",
                    es: "Mantenimiento del jardín",
                  },
                  recommended: true,
                },
              ],
            },
          },
        });
      },
    );
    await page.goto("./createInvoice");
    const editor = page.locator(".document-editor");
    await editor
      .getByLabel(es ? "Cliente" : "Client", { exact: true })
      .selectOption("c1");
    await editor
      .getByRole("button", { name: es ? "Continuar" : "Continue", exact: true })
      .click();
    await editor
      .getByRole("button", { name: es ? "Continuar" : "Continue", exact: true })
      .click();
    const item = editor.getByRole("button", {
      name: es ? "Ítem" : "Item",
      exact: true,
    });
    await item.hover();
    await expect(page.getByRole("tooltip")).toContainText(
      es
        ? "Línea facturable del editor actual."
        : "Billable line from the existing editor.",
    );
    await expect(page.getByRole("tooltip")).toContainText(
      es ? "Ejemplo: Mantenimiento del jardín" : "Example: Garden maintenance",
    );
    await page.keyboard.press("Escape");
    await expect(page.getByRole("tooltip")).toHaveCount(0);
    await page.mouse.move(0, 0);
    const checklist = editor.getByRole("button", {
      name: "Checklist",
      exact: true,
    });
    await checklist.focus();
    await expect(page.getByRole("tooltip")).toContainText(
      es ? "Lista de ítems con casillas" : "List of items with checkboxes",
    );
    await page.keyboard.press("Escape");
    const guide = editor.locator(".invoice-action-guide");
    await guide.locator("summary").click();
    await expect(
      guide.getByText(es ? "Recomendado" : "Recommended", { exact: false }),
    ).toBeVisible();
    await expect(guide.locator("dd")).toHaveCount(18);
    await expect(guide).toContainText(
      es
        ? "No aplica un descuento global"
        : "does not automatically apply a document-wide discount",
    );
    expect(await editor.locator(".invoice-line-card").count()).toBe(1);
    expect(writes).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath(`invoice-actions-${language}.png`),
      fullPage: true,
    });
  });

test("invoice client search exposes matching names and preserves the selected client outside results", async ({
  page,
}, info) => {
  const { writes, errors } = await setup(page, true, false, "es");
  const clients = [
    {
      _id: "c1",
      groupId: "g1",
      name: "Las Alondras Playa",
      isActive: true,
      billing: {
        legalName: "Com. de Prop. Las Alondras Playa",
        taxId: "H053779633",
      },
    },
    {
      _id: "c2",
      groupId: "g1",
      name: "Alqueria",
      isActive: true,
      billing: { legalName: "Com. de Prop. Alqueria", taxId: "B12345678" },
    },
  ];
  const searches: string[] = [];
  await page.route(/\/api\/clients\?/, async (route) => {
    const params = new URL(route.request().url()).searchParams;
    expect(params.get("groupId")).toBe("g1");
    expect(params.get("skip")).toBe("0");
    const q = params.get("q") || "";
    searches.push(q);
    await route.fulfill({
      json: q
        ? clients.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()))
        : [clients[0]],
    });
  });
  await page.route(/\/api\/clients\/c[12]$/, (route) =>
    route.fulfill({
      json: clients.find((c) => route.request().url().endsWith(c._id)),
    }),
  );
  await page.goto("./createInvoice");
  const editor = page.locator(".document-editor"),
    picker = editor.getByLabel("Cliente", { exact: true });
  await picker.selectOption("c1");
  await expect(
    editor.getByRole("heading", { name: "Las Alondras Playa", exact: true }),
  ).toBeVisible();
  const search = editor.getByRole("searchbox");
  const searchTab = editor.getByRole("tab", { name: "Buscar por nombre…" });
  const selectTab = editor.getByRole("tab", { name: "Selecciona un cliente" });
  await selectTab.press("ArrowLeft");
  await expect(searchTab).toBeFocused();
  await expect(searchTab).toHaveAttribute("aria-selected", "true");
  await search.fill(" Alqueria ");
  const result = editor
    .locator(".invoice-client-search-results")
    .getByRole("button", { name: /Alqueria/ });
  await expect(result).toBeVisible();
  await expect(editor.getByRole("tabpanel")).toBeVisible();
  expect(searches).toContain("Alqueria");
  await search.press("Enter");
  await expect(result).toBeFocused();
  await expect(
    editor.getByRole("heading", { name: "Cliente", exact: true }),
  ).toBeVisible();
  await result.press("Enter");
  await expect(search).toHaveValue("");
  await expect(
    editor.getByRole("heading", { name: "Alqueria", exact: true }),
  ).toBeVisible();
  await selectTab.click();
  await expect(picker).toHaveValue("c2");
  await expect(picker.locator("option:checked")).toHaveText("Alqueria");
  await searchTab.click();
  await search.fill("No existe");
  await expect(
    editor.locator(".invoice-client-search-results button"),
  ).toHaveCount(0);
  await expect(
    editor.getByText("No se encontraron clientes. Prueba con otro nombre.", { exact: true }),
  ).toBeVisible();
  await selectTab.click();
  await expect(picker.locator("option:checked")).toHaveText("Alqueria");
  await searchTab.click();
  await expect(search).toHaveValue("No existe");
  await search.fill("Alqueria");
  await expect(result).toBeVisible();
  await page.screenshot({
    path: info.outputPath("invoice-client-search.png"),
    fullPage: true,
  });
  expect(writes).toEqual([]);
  expect(errors).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

function reviewPdfFixture() {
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

for (const kind of ["invoice", "quotation"] as const) test(`${kind} final step separates summary and saved PDF without saving on tab changes`, async ({ page, isMobile }) => {
  const { writes } = await setup(page);
  let previews = 0;
  await page.route(`**/api/${kind === "invoice" ? "invoices" : "presupuestos"}/d1/pdf/preview`, route => {
    previews++;
    return route.fulfill({ contentType: "application/pdf", body: reviewPdfFixture() });
  });
  await page.goto(kind === "invoice" ? "./createInvoice" : "./createQuotation");
  const editor = page.locator(".document-editor");
  await editor.getByLabel("Client", { exact: true }).selectOption("c1");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByLabel("Description 1", { exact: true }).fill("Garden maintenance");
  await editor.getByLabel("Unit price 1", { exact: true }).fill("300");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  if(isMobile) {
  await expect(editor.getByRole("tab", { name: "Summary", exact: true })).toHaveAttribute("aria-selected", "true");
  await editor.getByRole("tab", { name: "Summary", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(editor.getByRole("tab", { name: "PDF", exact: true })).toBeFocused();
  }
  await expect(editor.getByText("The complete PDF requires a saved document. Opening this view does not save or issue it.")).toBeVisible();
  expect(writes).toHaveLength(0);
  expect(previews).toBe(0);
  const feedbackDecision22 = answerConfirmation(page, 'accept');
  await editor.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect.poll(() => previews).toBeGreaterThan(0);
  await feedbackDecision22;
  await expect(editor.locator(".hexora-pdf canvas").first()).toBeVisible();
  expect(writes).toHaveLength(1);
  if(isMobile) await editor.getByRole("tab", { name: "Summary", exact: true }).click();
  await expect(editor.locator(".review-summary")).toContainText("Garden maintenance");
  expect(writes).toHaveLength(1);
});

for (const kind of ["receipts","presupuestos"] as const) test(`${kind} edit menu restores existing fields and retains changes across steps`,async({page},info)=>{
 const {documents,writes}=await setup(page);
 const receipt=kind==="receipts";
 await page.route(`**/api/${kind}/existing1/pdf/preview`,route=>route.fulfill({contentType:"application/pdf",body:reviewPdfFixture()}));
 documents.set(kind,{_id:"existing1",groupId:"g1",clientId:"c1",clientName:"Client One",status:"draft",issueDate:"2026-12-01",currency:"EUR",notes:"Keep existing notes",total:100,[receipt?"receiptNumber":"presupuestoNumber"]:"EDIT-01",[receipt?"lines":"blocks"]:[receipt?{description:"Original work",quantity:1,unitPrice:100,unit:"unit",lineTotal:100}:{type:"item",description:"Original work",qty:1,unitPrice:100,taxRate:0}]});
 await page.goto(receipt?"./receipts":"./presupuestos");
 await page.getByRole("button",{name:"More actions: EDIT-01",exact:true}).click();
 await page.getByRole("menuitem",{name:receipt?"Edit receipt":"Edit quotation",exact:true}).click();
 const editor=page.locator(".document-editor");
 await expect(editor.getByRole("heading",{level:1})).toContainText(receipt?"Edit receipt":"Edit quotation");
 await expect(editor.getByRole("heading",{level:1})).toContainText("EDIT-01");
 if(!receipt && await editor.getByLabel("Description 1",{exact:true}).isHidden()) await editor.getByRole("button",{name:"Edit 1",exact:true}).click();
 await expect(editor.getByLabel("Description 1",{exact:true})).toHaveValue("Original work");
 await editor.getByLabel("Description 1",{exact:true}).fill("Reviewed work");
 await editor.getByRole("button",{name:"Previous",exact:true}).click();
 await expect(editor.getByLabel("Date",{exact:true})).toHaveValue("2026-12-01");await expect(editor.getByLabel("Document note",{exact:true})).toHaveValue("Keep existing notes");
 await editor.getByRole("button",{name:"Continue",exact:true}).click();
 if(!receipt && await editor.getByLabel("Description 1",{exact:true}).isHidden()) await editor.getByRole("button",{name:"Edit 1",exact:true}).click();
 await expect(editor.getByLabel("Description 1",{exact:true})).toHaveValue("Reviewed work");
 if(receipt) { await expect(editor.getByRole("button",{name:"New group",exact:true})).toHaveCount(0); await expect(editor.getByText("Payment status",{exact:true})).toHaveCount(0); await expect(editor.getByLabel("Document note",{exact:true})).toHaveCount(0); }
 await page.screenshot({path:info.outputPath(`${kind}-edit.png`),fullPage:true});
 await editor.getByRole("button",{name:"Continue",exact:true}).click();
 const feedbackDecision23 = answerConfirmation(page, 'accept');await editor.getByRole("button",{name:"Save draft",exact:true}).click();
 await feedbackDecision23;
  await expect(editor.getByText("Document saved and verified on the server.",{exact:true})).toBeVisible();
 if(info.project.name==="mobile") await editor.getByRole("tab",{name:"PDF",exact:true}).click();
 await expect(editor.locator(".hexora-pdf canvas").first()).toBeVisible();
 expect(writes).toHaveLength(1);expect(writes[0].path).toBe(`/${kind}/existing1${receipt?"":"/draft"}`);expect(writes[0].body).not.toHaveProperty("totals");expect(writes[0].body[receipt?"lines":"blocks"]).toMatchObject([{description:"Reviewed work"}]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test("document screens switch by click without reloading and retain their own drafts", async ({ page }) => {
  const { writes, errors } = await setup(page);
  await page.goto("./createReceipt");
  const editor = page.locator(".document-editor");
  await editor.getByLabel("Client", { exact: true }).selectOption("c1");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByLabel("Description 1", { exact: true }).fill("Receipt navigation draft");
  const marker = await page.evaluate(() => {
    const value = crypto.randomUUID();
    Object.assign(window, { navigationTestMarker: value });
    return value;
  });
  for (const [branch, action, destination] of [
    ["Invoices", "Create invoice", "createInvoice"],
    ["Quotations", "New quotation", "createQuotation"],
  ]) {
    if (await page.locator(".app-shell").evaluate(el => el.classList.contains("compact")))
      await page.locator(".collapse-action").click();
    const tree = page.locator(".navigation-tree");
    for (const label of ["Income", branch]) {
      const button = tree.getByRole("button", { name: label, exact: true });
      if (await button.getAttribute("aria-expanded") !== "true") await button.click();
    }
    await tree.getByRole("button", { name: action, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/${destination}$`));
    await expect(page.locator(`#workspace-tab-${destination}`)).toHaveAttribute("aria-selected", "true");
    await expect(editor.getByRole("heading", { level: 1 })).toHaveText(action);
    await editor.getByLabel("Client", { exact: true }).selectOption("c1");
  }
  await page.locator("#workspace-tab-createReceipt").click();
  await expect(page).toHaveURL(/\/createReceipt$/);
  await expect(editor.getByLabel("Description 1", { exact: true })).toHaveValue("Receipt navigation draft");
  await page.goBack();
  await expect(page).toHaveURL(/\/createQuotation$/);
  await expect(editor.getByLabel("Client", { exact: true })).toHaveValue("c1");
  await page.goForward();
  await expect(editor.getByLabel("Description 1", { exact: true })).toHaveValue("Receipt navigation draft");
  expect(await page.evaluate(() => Reflect.get(window, "navigationTestMarker"))).toBe(marker);
  expect(writes).toEqual([]);
  expect(errors).toEqual([]);
});

test("development shell refresh preserves the active receipt and React root", async ({ page }) => {
  test.skip(process.env.HEXORA_TEST_HMR !== "1", "Opt-in check against a running Vite development server");
  const { errors, writes } = await setup(page);
  await page.goto("./createReceipt");
  await page.getByLabel("Client", { exact: true }).selectOption("c1");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Description 1", { exact: true }).fill("Retain through hot update");
  const marker = await page.evaluate(() => {
    const value = crypto.randomUUID();
    Object.assign(window, { navigationTestMarker: value });
    return value;
  });
  const { stat, utimes } = await import("node:fs/promises");
  const file = new URL("../../src/app/shell.tsx", import.meta.url);
  const original = await stat(file);
  const updated = page.waitForEvent("console", message => message.text().includes("hot updated: /src/app/shell.tsx"));
  await utimes(file, original.atime, new Date());
  await updated;
  // Allow the refresh propagation to settle, including any erroneous root reload.
  await page.waitForTimeout(1000);
  await expect(page.getByLabel("Description 1", { exact: true })).toHaveValue("Retain through hot update");
  expect(await page.evaluate(() => Reflect.get(window, "navigationTestMarker"))).toBe(marker);
  expect(errors).toEqual([]);
  expect(writes).toEqual([]);
});

test("long AI proposals keep acceptance accessible and open editable lines", async ({ page }, info) => {
  if (info.project.name === "desktop") await page.setViewportSize({ width: 1318, height: 760 });
  const { writes } = await setup(page);
  await page.route("**/api/invoices/lines/ai-chat", route => route.fulfill({ json: {
    reply: "Review these proposed services",
    draftLines: Array.from({ length: 12 }, (_, i) => ({
      description: `Garden maintenance service ${i + 1}: pruning, cleaning and irrigation inspection`,
      quantity: i + 1, unitPrice: 35, taxRate: 21,
    })),
  } }));
  await page.goto("./createInvoice");
  const editor = page.locator(".document-editor");
  await editor.getByLabel("Client", { exact: true }).selectOption("c1");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByRole("button", { name: "Continue", exact: true }).click();

  await editor.getByLabel("Message for the invoice assistant", { exact: true }).fill("Prepare twelve services");
  await editor.getByLabel("Message for the invoice assistant", { exact: true }).press("Enter");
  const apply = editor.getByRole("button", { name: "Apply and continue", exact: true });
  await expect(apply).toBeEnabled();
  if (info.project.name === "desktop") {
    await expect(apply).toBeInViewport();
    const body = editor.getByRole("region", { name: "Review proposal", exact: true });
    expect(await body.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
    await body.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await expect(apply).toBeInViewport();
  }
  const feedbackDecision24 = answerConfirmation(page, 'dismiss');
  await apply.click();
  await feedbackDecision24;
  await expect(apply).toBeEnabled();
  const feedbackDecision25 = answerConfirmation(page, 'accept');
  await editor.getByRole("button", { name: "Apply and edit", exact: true }).click();
  await feedbackDecision25;
  await expect(editor.locator(".invoice-line-card")).toHaveCount(12);
  const description = editor.getByLabel("Description 1", { exact: true });
  if (await description.isHidden()) await editor.getByRole("button", { name: "Edit 1", exact: true }).click();
  await description.fill("Reviewed garden maintenance");
  await expect(description).toHaveValue("Reviewed garden maintenance");
  const selectMode = async (name: string) => {
    const summary = page.locator('.mobile-step-summary');
    if(await summary.isVisible() && await summary.getAttribute('aria-expanded') === 'false') await summary.click();
    await editor.locator('.workflow-stepper').getByRole('button', {name, exact:true}).click();
    if(await summary.isVisible()) await summary.click();
  };
  await selectMode('AI Chat');
  await editor.getByLabel('Message for the invoice assistant', {exact:true}).fill('Propose replacements');
  await editor.getByLabel('Message for the invoice assistant', {exact:true}).press('Enter');
  const feedbackDecision26 = answerConfirmation(page, 'accept');
  await editor.getByRole('button',{name:'Discard proposal',exact:true}).click();
  await selectMode('Manual');
  if(await description.isHidden()) await editor.getByRole('button',{name:'Edit 1',exact:true}).click();
  await feedbackDecision26;
  await expect(description).toHaveValue('Reviewed garden maintenance');
  expect(writes).toHaveLength(0);
});

test('invoice AI proposal refresh, discard and apply continue preserve editor data', async ({page}, info) => {
  const {writes} = await setup(page);
  let revision = 0;
  await page.route('**/api/invoices/lines/ai-chat', route => route.fulfill({json: {
    reply: 'Proposal ready for review',
    draftLines: [{description: `Reviewed service ${++revision}`, quantity: 2, unit: 'hour', unitPrice: 35, taxRate: 21}],
  }}));
  await page.goto('./createInvoice');
  const editor = page.locator('.document-editor');
  await editor.getByLabel('Client', {exact:true}).selectOption('c1');
  await editor.getByRole('button',{name:'Continue',exact:true}).click();
  await editor.getByRole('button',{name:'Continue',exact:true}).click();
  await expect(editor.getByRole('group',{name:'Editing mode'})).toHaveCount(0);
  const input = editor.getByLabel('Message for the invoice assistant',{exact:true});
  await input.fill('First line\nSecond line'); await input.press('Enter');
  const proposal = editor.locator('.invoice-ai-proposal');
  await expect(proposal).toContainText('Reviewed service 1');
  await expect(editor.locator('.invoice-ai-pending')).toHaveCount(0);
  await expect(editor.getByRole('button',{name:'Continue',exact:true})).toBeDisabled();
  await input.fill('Update the proposal'); await input.press('Enter');
  if(info.project.name === 'mobile') await editor.locator('.invoice-mobile-review').click();
  await expect(proposal.getByText('Reviewed service 2', {exact:true})).toBeInViewport();
  await expect(proposal).not.toContainText('Reviewed service 1');
  await proposal.evaluate(async el => { await Promise.all(el.getAnimations({subtree:true}).map(a=>a.finished.catch(()=>{}))); });
  await page.screenshot({path:info.outputPath('invoice-ai-proposal.png')});
  const feedbackDecision27 = answerConfirmation(page, 'dismiss');
  await proposal.getByRole('button',{name:'Discard proposal',exact:true}).click();
  await feedbackDecision27;
  await expect(proposal).toBeVisible();
  const feedbackDecision28 = answerConfirmation(page, 'accept');
  await proposal.getByRole('button',{name:'Discard proposal',exact:true}).click();
  await feedbackDecision28;
  await expect(proposal).toHaveCount(0);
  await input.fill('Generate again'); await input.press('Enter');
  await autoConfirm(page);
  await editor.getByRole('button',{name:'Apply and continue',exact:true}).click();
  await expect(editor.locator('.document-review-layout')).toBeVisible();
  await expect(editor.locator('.document-review-layout')).toContainText('Reviewed service 3');
  stopAutoConfirm(page);
  expect(writes.filter(w => w.method === 'POST' && w.path === '/invoices')).toHaveLength(1);
});

for (const competingDate of [false, true]) test(`invoice date edit ${competingDate ? "blocks competing date" : "preserves unrelated server correction"}`, async ({ page }) => {
  const { documents, writes, errors } = await setup(page);
  documents.set("invoices", {
    _id: "i1", groupId: "g1", clientId: "c1", clientName: "Client One",
    status: "draft", invoiceNumber: "INV-TEST", issueDate: "2026-10-26T12:00:00Z",
    currency: "EUR", total: 121, notes: "", updatedAt: "2026-12-01T10:00:00Z",
    clientSnapshot: { billingName: "Client One", taxId: "H053779633" },
    blocks: [{ blockId: "b1", type: "item", description: "Maintenance", qty: 1, unitPrice: 100, taxRate: 21, unit: "unit" }],
  });
  await page.goto("./invoices");
  await page.getByRole("button", { name: "Drafts", exact: true }).click();
  await page.getByText("Client One", { exact: true }).first().click();
  await page.getByRole("button", { name: "Edit document", exact: true }).click();
  const editor = page.locator(".document-editor");
  await editor.getByRole("button", { name: "Previous", exact: true }).click();
  await editor.getByLabel("Date", { exact: true }).fill("2026-10-27");
  documents.set("invoices", {
    ...documents.get("invoices")!, updatedAt: "2026-12-04T10:00:00Z",
    notes: "Remote note", clientSnapshot: { billingName: "Client One", taxId: "H05377963" },
    ...(competingDate ? { issueDate: "2026-10-28T12:00:00Z" } : {}),
  });
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  if (competingDate) {
    await expect(editor.getByRole("alert")).toContainText("changed on the server");
    expect(writes).toHaveLength(0);
  } else {
    await expect.poll(() => writes.length).toBe(1);
    expect(writes[0].body).toEqual({ issueDate: "2026-10-27" });
    await expect(editor.getByRole("button", { name: "Issue invoice", exact: true })).toBeEnabled();
    expect(documents.get("invoices")).toMatchObject({ issueDate: "2026-10-27", notes: "Remote note", clientSnapshot: { taxId: "H05377963" } });
    const confirmIssue = answerConfirmation(page, "accept");
    await editor.getByRole("button", { name: "Issue invoice", exact: true }).click();
    await confirmIssue;
    await expect.poll(() => documents.get("invoices")?.status).toBe("issued");
    expect(writes.filter(write => write.path.endsWith("/issue"))).toHaveLength(1);
  }
  expect(errors).toEqual([]);
});
