import { answerConfirmation, autoConfirm, stopAutoConfirm } from "./confirmation-test";
import { test, expect, type Page } from "@playwright/test";
async function setup(
  page: Page,
  opts: { readonly?: boolean; uncertain?: boolean; existing?: boolean; locale?: string } = {},
) {
  const writes: { path: string; body: any }[] = [];
  let content: any = {
    name: "Service proposal",
    title: "Maintenance for [CLIENTE]",
    variables: { CLIENTE: "Client One" },
    sections: [
      {
        key: "s1",
        title: "Scope",
        body: "Original scope",
        items: [],
        enabled: true,
      },
    ],
    computedVariables: { TOTAL: { operation: "sum" } },
    images: [],
  };
  let saved = !!opts.existing,
    status = opts.existing ? "issued" : "draft";
  let images: any[] = [];
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api", "");
    const method = route.request().method();
    let data: unknown = {};
    if (path === "/auth/profile") data = { _id: "u1", userName: "tester" };
    else if (path === "/users/me/preferences")
      data = { locale: opts.locale || "en", navigationDisplayMode: "iconsOnly" };
    else if (path === "/groups/user/tester")
      data = [{ _id: "g1", name: "One" }];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: opts.readonly ? "member" : "owner",
        permissions: { canViewAllData: true, canManageBilling: !opts.readonly },
      };
    else if (path === "/presupuestos/templates/group/g1")
      data = { templates: [{ ...content, id: "t1", groupId: "g1" }] };
    else if (path === "/presupuestos/templates/defaults")
      data = { templates: [] };
    else if (path === "/presupuestos/image-library/group/g1") {
      if (method === "POST") {
        images = [
          {
            id: "im1",
            groupId: "g1",
            name: "Garden",
            url: "https://example.com/image.png",
            blobName: "g1/image.png",
          },
        ];
        data = { image: images[0] };
        writes.push({ path, body: { upload: true } });
      } else data = { images };
    } else if (
      path === "/presupuestos/image-library/im1" &&
      method === "DELETE"
    ) {
      images = [];
      data = { ok: true };
      writes.push({ path, body: {} });
    } else if (path === "/presupuestos/p1/create-advance-invoice") {
      writes.push({ path, body: route.request().postDataJSON() });
      data = { presupuestoId: "p1", invoiceId: "i1" };
    } else if (path === "/presupuestos/documents" && method === "POST") {
      writes.push({ path, body: route.request().postDataJSON() });
      if (opts.uncertain) return route.abort();
      content = route.request().postDataJSON();
      saved = true;
      data = {
        presupuesto: {
          id: "p1",
          groupId: "g1",
          status,
          proposalTemplate: content,
        },
      };
    } else if (path === "/presupuestos/p1/template-variables" && method === "GET")
      data = { presupuestoId: "p1", status, unresolvedKeys: [], variables: [] };
    else if (path === "/presupuestos/p1/template-content")
      data = {
        presupuestoId: "p1",
        groupId: "g1",
        status,
        content,
        variableFields: [
          {
            key: "TOTAL",
            label: "Total",
            isAutomatic: true,
            resolvedValue: 100,
          },
        ],
      };
    else if (path === "/presupuestos/p1/issue") {
      writes.push({ path, body: {} });
      status = "issued";
      data = { id: "p1", groupId: "g1", status };
    } else if (path === "/presupuestos/p1")
      data = { id: "p1", groupId: "g1", status, proposalTemplate: content };
    else if (path === "/presupuestos/templates/t1" && method === "PATCH") {
      writes.push({ path, body: route.request().postDataJSON() });
      content = route.request().postDataJSON();
      data = { ...content, id: "t1", groupId: "g1" };
    } else if (path === "/presupuestos/templates/ai-chat")
      data = {
        reply: "Review this proposal",
        draftTemplate: { ...content, title: "AI draft" },
      };
    else if (path === "/presupuestos/group/g1")
      data = saved
        ? [
            {
              id: "p1",
              groupId: "g1",
              status,
              presupuestoKind: "document",
              proposalTemplate: content,
            },
          ]
        : [];
    await route.fulfill({ json: data });
  });
  await autoConfirm(page);
  return writes;
}
test("creates a document from a template and issues only its saved version", async ({
  page,
}) => {
  const writes = await setup(page);
  await page.goto("./createProposal");
  await page.getByLabel("Start from a template").selectOption("t1");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue(
    "Service proposal",
  );
  await page.getByLabel("Title", { exact: true }).fill("Reviewed proposal");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Saved." }),
  ).toHaveText("Saved.");
  expect(writes[0].body.templateId).toBe("t1");
  expect(writes[0].body.computedVariables).toEqual({
    TOTAL: { operation: "sum" },
  });
  await page.getByRole("button", { name: "Issue", exact: true }).click();
  await expect(page.getByLabel("Reason for change")).toBeVisible();
  await page.screenshot({path: `/tmp/hexora-proposal-${test.info().project.name}.png`, fullPage:true});
  expect(writes.filter((w) => w.path.endsWith("/issue"))).toHaveLength(1);
});
test("template AI is reviewed and applied without silently saving", async ({
  page,
}) => {
  const writes = await setup(page);
  await page.goto("./proposalTemplates");
  await page
    .getByRole("combobox", { name: "Template", exact: true })
    .selectOption("t1");
  await page.getByText("Design template with AI", { exact: true }).click();
  await page.getByLabel("Describe the template you need…").fill("Improve title");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("Proposal pending application")).toBeVisible();
  expect(writes).toHaveLength(0);
  await page.getByRole("button", { name: "Apply to draft" }).click();
  await expect(page.getByLabel("Title", { exact: true }).first()).toHaveValue(
    "AI draft",
  );
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Saved." }),
  ).toHaveText("Saved.");
  expect(writes[0].body.title).toBe("AI draft");
});
test("read-only members cannot edit or save templates", async ({ page }) => {
  await setup(page, { readonly: true });
  await page.goto("./proposalTemplates");
  await page
    .getByRole("combobox", { name: "Template", exact: true })
    .selectOption("t1");
  await expect(page.getByLabel("Name", { exact: true })).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Save", exact: true }),
  ).toHaveCount(0);
});
test("uncertain saves keep the draft and block duplicate submission", async ({
  page,
}) => {
  const writes = await setup(page, { uncertain: true });
  await page.goto("./createProposal");
  await page.getByLabel("Start from a template").selectOption("t1");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").filter({hasText:"Could not confirm"})).toContainText("Could not confirm");
  await expect(
    page.getByRole("button", { name: "Save", exact: true }),
  ).toBeDisabled();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue(
    "Service proposal",
  );
  expect(writes).toHaveLength(1);
});

test("uploads and deletes business image assets", async ({ page }) => {
  const writes = await setup(page);
  await page.goto("./proposalImages");
  await page.getByLabel("Image name").fill("Garden");
  await page
    .getByLabel("Upload image")
    .setInputFiles({
      name: "garden.png",
      mimeType: "image/png",
      buffer: Buffer.from("fixture"),
    });
  await expect(page.getByText("Garden", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("No images yet.")).toBeVisible();
  expect(writes).toHaveLength(2);
});
test("converts an issued proposal to an advance invoice with server calculations", async ({
  page,
}) => {
  const writes = await setup(page, { existing: true });
  await page.goto("./proposals");
  await page.getByRole("button", { name: "Drafts", exact: true }).click();
  await page.getByText("Create invoice or receipt", { exact: true }).click();
  await page
    .getByRole("combobox", { name: "Document type" })
    .selectOption("create-advance-invoice");
  await page.getByLabel("Advance percentage").fill("20");
  await page.getByLabel("Project base (optional)").fill("1000");
  await page
    .getByRole("button", { name: "Create document", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Open created document" }),
  ).toBeVisible();
  expect(writes[0].body).toEqual({
    advanceConfig: { percent: 20, projectBaseAmount: 1000 },
  });
  await expect(
    page.getByRole("button", { name: "Create document", exact: true }),
  ).toBeDisabled();
});

test("quotation variables preserve automatic fields, issued reasons and scoped drafts", async ({ page }) => {
  await setup(page, { existing: true });
  const writes: any[] = [];
  let name = "Client One";
  await page.route("**/api/presupuestos/p1/template-variables", async route => {
    if (route.request().method() === "PATCH") {
      writes.push(route.request().postDataJSON());
      name = route.request().postDataJSON().variables.CLIENTE || "Automatic client";
      return route.fulfill({ json: { ok: true, presupuestoId: "p1" } });
    }
    await route.fulfill({ json: { presupuestoId: "p1", status: "issued", unresolvedKeys: ["NOTA"], variables: [
      { key: "CLIENTE", label: "Client", value: name, resolvedValue: name, automaticValue: "Automatic client", occurrences: ["title"] },
      { key: "NOTA", label: "Note", value: null, resolvedValue: "", occurrences: ["intro"] },
      { key: "TOTAL", label: "Total", value: 100, resolvedValue: 100, isAutomatic: true },
    ] } });
  });
  await page.goto("./proposalVariables");
  await page.getByLabel("Proposal", { exact: true }).selectOption("p1");
  await expect(page.getByLabel("Custom value: NOTA", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Custom value: CLIENTE", { exact: true })).toHaveCount(0);
  await page.getByLabel("Show variables", { exact: true }).selectOption("all");
  await expect(page.getByLabel("Custom value: TOTAL", { exact: true })).toBeDisabled();
  await page.getByLabel("Custom value: CLIENTE", { exact: true }).fill("Changed client");
  const save = page.getByRole("button", { name: "Review and save variables", exact: true });
  await expect(save).toBeDisabled();
  await page.getByLabel("Reason for change", { exact: true }).fill("Correct client name");
  if ((page.viewportSize()?.width ?? 1200) <= 700) {
    await page.locator('.tab-history summary').click();
    const rows = page.locator('.workspace-switcher-row');
    const activeIndex = await rows.evaluateAll(items => items.findIndex(row => row.querySelector('[aria-current="page"]')));
    await rows.getByRole('button', {name:'Home',exact:true}).click();
    await page.locator('.tab-history summary').click();
    await rows.nth(activeIndex).locator('button').first().click();
  } else {
    await page.getByRole("tab", { name: "Home", exact: true }).click();
    await page.getByRole("tab", { name: /^Variables/ }).click();
  }
  await expect(page.getByLabel("Custom value: CLIENTE", { exact: true })).toHaveValue("Changed client");
  await save.click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  expect(writes).toEqual([{ variables: { CLIENTE: "Changed client" }, reason: "Correct client name" }]);
  await page.getByLabel("Custom value: CLIENTE", { exact: true }).fill("");
  await page.getByLabel("Reason for change", { exact: true }).fill("Restore automatic value");
  await save.click();
  await expect.poll(() => writes.length).toBe(2);
  expect(writes[1].variables).toEqual({ CLIENTE: null });
});

test("quotation variables reject foreign responses and hide writes for readers", async ({ page }) => {
  await setup(page, { existing: true, readonly: true });
  let foreign = true;
  await page.route("**/api/presupuestos/p1/template-variables", route => route.fulfill({ json: { presupuestoId: foreign ? "other" : "p1", status: "issued", unresolvedKeys: [], variables: [{ key: "CLIENTE", label: "Client", value: "Existing" }] } }));
  await page.goto("./proposalVariables");
  await page.getByLabel("Proposal", { exact: true }).selectOption("p1");
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByRole("button", { name: "Review and save variables" })).toHaveCount(0);
  foreign = false;
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await page.getByLabel("Show variables", { exact: true }).selectOption("all");
  await expect(page.getByLabel("Custom value: CLIENTE", { exact: true })).toBeDisabled();
});

test("quotation row menu opens the document editor and variable failures retain edits", async ({ page }) => {
  await setup(page, { existing: true });
  await page.goto("./proposals");
  await page.getByRole("button", { name: /^More actions:/ }).click();
  await page.getByRole("menuitem", { name: "Edit document", exact: true }).click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Maintenance for [CLIENTE]");
  let writes = 0;
  await page.route("**/api/presupuestos/p1/template-variables", route => {
    if (route.request().method() === "PATCH") { writes++; return route.abort(); }
    return route.fulfill({ json: { presupuestoId: "p1", status: "issued", unresolvedKeys: ["NOTA"], variables: [{ key: "NOTA", label: "Note", value: null }] } });
  });
  await page.goto("./proposalVariables");
  await page.getByLabel("Proposal", { exact: true }).selectOption("p1");
  await page.getByLabel("Custom value: NOTA", { exact: true }).fill("Retain this note");
  await page.getByLabel("Reason for change", { exact: true }).fill("Add scope details");
  stopAutoConfirm(page);
  page.removeAllListeners("dialog");
  const confirmation1 = answerConfirmation(page, "dismiss");
  await page.getByRole("button", { name: "Review and save variables", exact: true }).click();
 await confirmation1;
  expect(writes).toBe(0);
  const confirmation2 = answerConfirmation(page, "accept");
  await page.getByRole("button", { name: "Review and save variables", exact: true }).click();
 await confirmation2;
  await expect(page.getByRole("alert")).toContainText("Could not confirm the result");
  await expect(page.getByLabel("Custom value: NOTA", { exact: true })).toHaveValue("Retain this note");
  await expect(page.getByRole("button", { name: "Review and save variables", exact: true })).toBeDisabled();
  expect(writes).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({path:test.info().outputPath("quotation-variables.png"),fullPage:true});
});

for (const operation of ["convert-to-invoice", "convert-to-receipt", "create-final-invoice"]) {
  test(`quotation conversion ${operation} preserves confirmation and duplicate guards`, async ({ page }) => {
    await setup(page, { existing: true });
    const writes: unknown[] = [];
    await page.route(`**/api/presupuestos/p1/${operation}`, route => {
      writes.push(route.request().postDataJSON());
      return route.fulfill({ json: { presupuestoId: "p1", ...(operation === "convert-to-receipt" ? { receiptId: "r1" } : { invoiceId: "i1" }) } });
    });
    await page.goto("./proposals");
    await page.getByRole("button", { name: "Drafts", exact: true }).click();
    await page.getByText("Create invoice or receipt", { exact: true }).click();
    await page.getByRole("combobox", { name: "Document type" }).selectOption(operation);
    if (operation === "create-final-invoice") await page.getByLabel("Advance invoice ID (optional)").fill("advance1");
    stopAutoConfirm(page);
  page.removeAllListeners("dialog");
    const confirmation3 = answerConfirmation(page, "dismiss");
    const create = page.getByRole("button", { name: "Create document", exact: true });
    await create.click();
 await confirmation3;
    expect(writes).toHaveLength(0);
    const confirmation4 = answerConfirmation(page, "accept");
    await create.click();
 await confirmation4;
    await expect(page.getByRole("button", { name: "Open created document" })).toBeVisible();
    await expect(create).toBeDisabled();
    expect(writes).toEqual([operation === "create-final-invoice" ? { advanceInvoiceId: "advance1" } : {}]);
  });
}

function templatePdfFixture() {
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

test("template tabs retain formatting, variables and sections with live and exact previews", async ({ page }, info) => {
  const writes = await setup(page);
  const previews: any[] = [];
  await page.route("**/api/presupuestos/templates/pdf/preview", route => {
    previews.push(route.request().postDataJSON());
    return route.fulfill({ contentType: "application/pdf", body: templatePdfFixture() });
  });
  await page.goto("./proposalTemplates");
  await page.getByRole("combobox", { name: "Template", exact: true }).selectOption("t1");
  const title = page.getByLabel("Title", { exact: true });
  await title.fill("Garden care");
  await title.focus();
  await title.press("ControlOrMeta+a");
  const formatting = page.getByRole("toolbar", { name: "Formatting", exact: true });
  if (info.project.name === "desktop") await expect(formatting.getByRole("button", { name: "Line break", exact: true })).toBeDisabled();
  await formatting.getByRole("button", { name: "Bold", exact: true }).click();
  await expect(title).toHaveValue("**Garden care**");
  await title.press("ArrowRight");
  await title.press("ArrowRight");
  await title.press("ArrowRight");
  await formatting.getByLabel("Insert variable", { exact: true }).selectOption("CLIENTE");
  await expect(title).toHaveValue("**Garden care**[CLIENTE]");
  await page.getByRole("button", { name: "Continue to data", exact: true }).click();
  await page.getByLabel("CLIENTE", { exact: true }).fill("Belman");
  await page.getByRole("tab", { name: "Sections", exact: true }).click();
  await page.getByText("Scope", { exact: true }).filter({ visible: true }).first().click();
  await page.getByLabel("Content", { exact: true }).fill("Updated maintenance scope");
  await page.getByRole("tab", { name: "Images", exact: true }).click();
  await expect(page.getByRole("button", { name: "Choose from library" })).toBeVisible();
  await page.getByRole("tab", { name: "Base template", exact: true }).click();
  await expect(title).toHaveValue("**Garden care**[CLIENTE]");
  if (await page.locator(".template-mobile-switch").isVisible()) await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(page.locator(".proposal-preview-paper")).toContainText("Garden careBelman");
  await page.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(page.locator(".proposal-preview-paper")).toContainText("Updated maintenance scope");
  await page.screenshot({ path: info.outputPath("template-quick-preview.png"), fullPage: true });
  await page.getByRole("button", { name: "Exact PDF", exact: true }).click();
  await expect(page.locator(".template-preview-pane .hexora-pdf canvas").first()).toBeVisible();
  expect(previews[0].template.title).toBe("**Garden care**[CLIENTE]");
  expect(previews[0].groupId).toBe("g1");
  expect(writes).toHaveLength(0);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("template-preview.pdf");
  await page.screenshot({ path: info.outputPath("template-exact-pdf.png"), fullPage: true });
  if (await page.locator(".template-mobile-switch").isVisible()) await page.getByRole("button", { name: "Editor", exact: true }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect.poll(() => writes.length).toBe(1);
  expect(writes[0].path).toBe("/presupuestos/templates/t1");
  expect(writes[0].body.variables.CLIENTE).toBe("Belman");
  expect(writes[0].body.sections[0].body).toBe("Updated maintenance scope");
});

test("template tabs support keyboard and a narrow dark workspace", async ({ page }, info) => {
  await setup(page, { locale: "es" });
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("./proposalTemplates");
  await page.getByRole("combobox", { name: "Plantilla", exact: true }).selectOption("t1");
  await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
  await page.getByRole("tab", { name: "Plantilla base", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Datos", exact: true })).toBeFocused();
  await page.getByLabel("CLIENTE", { exact: true }).fill("Retained client");
  await page.getByRole("button", { name: "Vista previa", exact: true }).click();
  await expect(page.locator(".proposal-preview-paper")).toContainText("Retained client");
  await page.screenshot({ path: info.outputPath("template-dark-mobile.png"), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Editor", exact: true }).click();
  await expect(page.getByLabel("CLIENTE", { exact: true })).toHaveValue("Retained client");
});

test("template preview discards an outdated response after editing", async ({ page }) => {
  const writes = await setup(page);
  let requested = false;
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/presupuestos/templates/pdf/preview", async route => {
    requested = true;
    await wait;
    await route.fulfill({ contentType: "application/pdf", body: templatePdfFixture() }).catch(() => {});
  });
  await page.goto("./proposalTemplates");
  await page.getByRole("combobox", { name: "Template", exact: true }).selectOption("t1");
  if (await page.locator(".template-mobile-switch").isVisible()) await page.getByRole("button", { name: "Preview", exact: true }).click();
  await page.getByRole("button", { name: "Exact PDF", exact: true }).click();
  await expect.poll(() => requested).toBe(true);
  if (await page.locator(".template-mobile-switch").isVisible()) await page.getByRole("button", { name: "Editor", exact: true }).click();
  await page.getByLabel("Title", { exact: true }).fill("Changed during preview");
  release();
  if (await page.locator(".template-mobile-switch").isVisible()) await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(page.getByRole("button", { name: "Exact PDF", exact: true })).toBeEnabled();
  await expect(page.locator(".proposal-preview-paper")).toContainText("Changed during preview");
  await expect(page.locator(".template-preview-pane .hexora-pdf")).toHaveCount(0);
  expect(writes).toHaveLength(0);
});

test("document flow migrates client selection, seasons and individual list items",async({page},info)=>{
 const writes=await setup(page);
 await page.route("**/api/clients?**",route=>route.fulfill({json:[{id:"c1",groupId:"g1",name:"Community",isActive:true,billing:{legalName:"Community Legal"}}]}));
 await page.route("**/api/presupuestos/templates/group/g1",route=>route.fulfill({json:{templates:[{id:"t1",groupId:"g1",name:"Annual maintenance",title:"Maintenance for [CLIENTE]",variables:{CLIENTE:"",SERVICIO_MANTENIMIENTO:"",MESES_TEMPORADA_ALTA:"Jun, Jul, Ago, Sep",MESES_TEMPORADA_BAJA:"Ene, Feb, Mar, Abr, May, Oct, Nov, Dic",DIAS_TEMPORADA_ALTA:"",FRECUENCIA_TEMPORADA_BAJA:"",TOTAL_MENSUAL:""},sections:[{key:"scope",title:"Garden scope",items:["Pruning","Irrigation"],enabled:true}]}]}}));
 await page.goto("./createProposal");await page.getByLabel("Start from a template").selectOption("t1");
 await page.getByRole("button",{name:"Continue to data",exact:true}).click();
 await page.getByRole("button",{name:"Community",exact:true}).click();
 await expect(page.getByText("Community Legal",{exact:true}).first()).toBeVisible();
 await page.getByRole("button",{name:"Garden and pool",exact:true}).click();
 await page.getByRole("button",{name:"May",exact:true}).click();
 await page.getByLabel("High-season frequency",{exact:true}).fill("3 times per week");
 await page.getByLabel("Low-season frequency",{exact:true}).fill("Once per week");
 await page.getByLabel("Monthly amount (optional)",{exact:true}).fill("1920");
 await page.screenshot({path:info.outputPath("proposal-data.png"),fullPage:true});
 await page.getByRole("button",{name:"Continue to sections",exact:true}).click();
 await page.locator(".proposal-section > summary").click();
 await page.getByRole("button",{name:"Add item",exact:true}).click();
 await page.getByLabel("Item 3 · Garden scope",{exact:true}).fill("Green waste removal");
 await page.getByRole("button",{name:"More actions: Item 3",exact:true}).click();
 await page.getByRole("menuitem",{name:"Move up",exact:true}).click();
 await expect(page.getByLabel("Item 2 · Garden scope",{exact:true})).toHaveValue("Green waste removal");
 await page.getByRole("button",{name:"Continue to images",exact:true}).click();
 await expect(page.getByRole("button",{name:"Choose from library",exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Save",exact:true}).click();
 await expect.poll(()=>writes.length).toBe(1);
 expect(writes[0].body.clientId).toBe("c1");expect(writes[0].body.variables.CLIENTE).toBe("Community Legal");expect(writes[0].body.variables.MESES_TEMPORADA_ALTA).toBe("May, Jun, Jul, Ago, Sep");expect(writes[0].body.variables.DIAS_TEMPORADA_ALTA).toBe("3 times per week");expect(writes[0].body.variables.TOTAL_MENSUAL).toBe("1920");expect(writes[0].body.sections[0].items).toEqual(["Pruning","Green waste removal","Irrigation"]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test("manual proposal client appears in exact PDF payload without saving",async({page})=>{
 const writes=await setup(page);const previews:any[]=[];
 await page.route("**/api/clients?**",route=>route.fulfill({json:[]}));
 await page.route("**/api/presupuestos/templates/pdf/preview",route=>{previews.push(route.request().postDataJSON());return route.fulfill({contentType:"application/pdf",body:templatePdfFixture()});});
 await page.goto("./createProposal");await page.getByLabel("Start from a template").selectOption("t1");
 await page.getByRole("button",{name:"Continue to data",exact:true}).click();
 await page.getByRole("button",{name:"Use manual name",exact:true}).click();await page.getByLabel("Manual client name").fill("Manual community");
 await page.getByLabel("Proposal name",{exact:true}).fill("Annual care");
 if(await page.locator(".template-mobile-switch").isVisible()) await page.getByRole("button",{name:"Preview",exact:true}).click();
 await page.getByRole("button",{name:"Exact PDF",exact:true}).click();await expect(page.locator(".template-preview-pane .hexora-pdf canvas").first()).toBeVisible();
 expect(previews[0].template.variables.CLIENTE).toBe("Manual community");expect(previews[0].template.name).toBe("Annual care");expect(writes).toHaveLength(0);
 const download=page.waitForEvent("download");await page.getByRole("button",{name:"Download PDF",exact:true}).click();expect((await download).suggestedFilename()).toBe("proposal-preview.pdf");
});

test("issuing warns about unresolved variables before confirmation", async ({ page }) => {
  const writes = await setup(page);
  await page.route("**/api/presupuestos/p1/template-variables", route =>
    route.fulfill({ json: { presupuestoId: "p1", status: "draft", unresolvedKeys: ["NOTA"], variables: [] } }));
  await page.goto("./createProposal");
  await page.getByLabel("Start from a template").selectOption("t1");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toHaveText("Saved.");
  stopAutoConfirm(page);
  page.removeAllListeners("dialog");
  await page.getByRole("button", { name: "Issue", exact: true }).click();
  await expect(page.locator('dialog.confirmation-dialog')).toContainText('[NOTA]');
  await answerConfirmation(page, 'dismiss');
  expect(writes.filter(w => w.path.endsWith("/issue"))).toHaveLength(0);
});

async function listFixture(page: Page) {
  const writes: { method: string; path: string; body?: any }[] = [];
  let rows = [
    { id: "p1", groupId: "g1", status: "draft", presupuestoKind: "document", clientName: "Alpha", proposalTemplate: { title: "First" } },
    { id: "p2", groupId: "g1", status: "draft", presupuestoKind: "document", clientName: "Beta", proposalTemplate: { title: "Second" } },
    { id: "p3", groupId: "g1", status: "issued", presupuestoNumber: "P-3", presupuestoKind: "document", clientName: "Gamma", proposalTemplate: { title: "Third" } },
  ];
  await page.route(/\/api\/presupuestos\/(group\/g1|p\d|p\d\/.+|documents)(\?.*)?$/, async route => {
    const path = new URL(route.request().url()).pathname.replace("/api", "");
    const method = route.request().method();
    const id = path.split("/")[2];
    if (path === "/presupuestos/group/g1") return route.fulfill({ json: rows });
    if (path === "/presupuestos/documents" && method === "POST") {
      writes.push({ method, path, body: route.request().postDataJSON() });
      rows = [...rows, { id: "p9", groupId: "g1", status: "draft", presupuestoKind: "document", clientName: "Gamma", proposalTemplate: { title: "Third" } }];
      return route.fulfill({ json: { presupuesto: { id: "p9", groupId: "g1", status: "draft" } } });
    }
    if (path.endsWith("/template-variables"))
      return route.fulfill({ json: { presupuestoId: id, status: "issued", unresolvedKeys: [], variables: [] } });
    if (path.endsWith("/template-content"))
      return route.fulfill({ json: { presupuestoId: id, groupId: "g1", status: "issued", clientId: "c3", content: { name: "Garden", title: "Third", variables: { CLIENTE: "Gamma" }, sections: [], presupuestoNumber: "P-3" } } });
    if (path.endsWith("/history")) return route.fulfill({ json: { presupuestoId: id, history: [] } });
    const row = rows.find(r => r.id === id);
    if (method === "DELETE") {
      writes.push({ method, path });
      rows = rows.filter(r => r.id !== id);
      return route.fulfill({ status: 204, body: "" });
    }
    if (row) return route.fulfill({ json: row });
    return route.fallback();
  });
  return writes;
}

test("duplicates a proposal as a new draft without copying numbering", async ({ page }) => {
  await setup(page, { existing: true });
  const writes = await listFixture(page);
  await page.goto("./proposals");
  await page.getByRole("cell", { name: "Gamma" }).click();
  await page.getByRole("button", { name: "Duplicate as draft", exact: true }).click();
  await expect(page.getByRole("button", { name: "Open copy", exact: true })).toBeVisible();
  const post = writes.find(w => w.path === "/presupuestos/documents")!;
  expect(post.body).toMatchObject({ groupId: "g1", clientId: "c3", clientName: "Gamma", name: "Garden (copy)", title: "Third" });
  expect(post.body).not.toHaveProperty("presupuestoNumber");
  await expect(page.getByRole("cell", { name: "Gamma" })).toHaveCount(2);
});

test("bulk deletes only selected proposal drafts after confirmation", async ({ page }) => {
  await setup(page, { existing: true });
  const writes = await listFixture(page);
  await page.goto("./proposals");
  await page.getByRole("cell", { name: "Alpha" }).click({ modifiers: ["ControlOrMeta"] });
  await page.getByRole("cell", { name: "Gamma" }).click({ modifiers: ["Shift"] });
  await expect(page.getByText("3 selected")).toBeVisible();
  const remove = page.getByRole("button", { name: "Delete drafts (2)", exact: true });
  stopAutoConfirm(page);
  page.removeAllListeners("dialog");
  const confirmation5 = answerConfirmation(page, "dismiss");
  await remove.click();
 await confirmation5;
  expect(writes.filter(w => w.method === "DELETE")).toHaveLength(0);
  const confirmation6 = answerConfirmation(page, "accept");
  await remove.click();
 await confirmation6;
  await expect(page.getByText("2 drafts deleted.")).toBeVisible();
  expect(writes.filter(w => w.method === "DELETE").map(w => w.path)).toEqual(["/presupuestos/p1", "/presupuestos/p2"]);
  await expect(page.getByRole("cell", { name: "Alpha" })).toHaveCount(0);
  await expect(page.getByRole("cell", { name: "Gamma" })).toBeVisible();
});

test("template editor is compact: catalogue dialog, shared toolbar and auto-sizing fields", async ({ page }, info) => {
  await setup(page);
  await page.route("**/api/presupuestos/templates/defaults", route => route.fulfill({ json: { templates: [
    { key: "garden", name: "Garden starter", description: "Seasonal garden maintenance", title: "Garden for [CLIENTE]", variables: { CLIENTE: "" }, sections: [] },
  ] } }));
  await page.goto("./proposalTemplates");
  await expect(page.getByRole("region", { name: "Recommended templates" })).toHaveCount(0);
  await page.getByRole("button", { name: "Browse templates", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Browse templates" });
  await expect(dialog.getByText("Seasonal garden maintenance")).toBeVisible();
  await dialog.getByRole("button", { name: /Garden starter/ }).first().click();
  await expect(dialog.locator(".proposal-preview-paper")).toContainText("Garden for");
  await page.screenshot({ path: info.outputPath("template-browser.png") });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "Browse templates", exact: true }).click();
  await dialog.getByRole("button", { name: "Use · Service proposal", exact: true }).click();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Service proposal");
  const title = page.getByLabel("Title", { exact: true });
  const intro = page.getByLabel("Introduction", { exact: true });
  const formatting = page.getByRole("toolbar", { name: "Formatting", exact: true });
  await expect(formatting.getByRole("button", { name: "Bold", exact: true })).toBeDisabled();
  const shortHeight = (await title.boundingBox())!.height;
  expect(shortHeight).toBeLessThan(60);
  await title.fill("One\nTwo\nThree\nFour");
  expect((await title.boundingBox())!.height).toBeGreaterThan(shortHeight + 30);
  await intro.fill("Hello ");
  await intro.press("End");
  await expect(page.locator(".rich-text-field[data-active]")).toContainText("Introduction");
  await formatting.getByLabel("Insert variable", { exact: true }).selectOption("CLIENTE");
  await expect(intro).toHaveValue("Hello [CLIENTE]");
  await expect(title).toHaveValue("One\nTwo\nThree\nFour");
  await intro.press("ControlOrMeta+a");
  await intro.press("ControlOrMeta+i");
  await expect(intro).toHaveValue("*Hello [CLIENTE]*");
  await page.screenshot({ path: info.outputPath("template-compact.png"), fullPage: true });
  // Measure in one frame: the desktop editor pane may still be scrolling.
  const row = await page.locator(".proposal-config-row").evaluate((el) => {
    const [name, watermark] = Array.from(el.querySelectorAll("input")).map((i) => i.getBoundingClientRect());
    return { width: el.getBoundingClientRect().width, offset: Math.abs(name.top - watermark.top) };
  });
  if (row.width >= 460) expect(row.offset).toBeLessThan(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});


test('cancelled template replacement retains catalogue and unsaved content', async({page})=>{
 const writes=await setup(page); await page.goto('./proposalTemplates');
 await page.getByRole('combobox',{name:'Template',exact:true}).selectOption('t1');
 await page.getByLabel('Title',{exact:true}).fill('Keep my edit');
 await page.getByRole('button',{name:'Browse templates',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Browse templates'});
 stopAutoConfirm(page);page.removeAllListeners('dialog');const confirmation7 = answerConfirmation(page, "dismiss");
 await dialog.getByRole('button',{name:'Use · Service proposal',exact:true}).click();
 await confirmation7;
 await expect(dialog).toBeVisible(); await expect(page.getByLabel('Title',{exact:true})).toHaveValue('Keep my edit');
 expect(writes).toHaveLength(0);
});

test('AI template proposal warns before overwriting subsequent manual edits',async({page})=>{
 const writes=await setup(page);await page.goto('./proposalTemplates');
 await page.getByRole('combobox',{name:'Template',exact:true}).selectOption('t1');
 await page.getByText('Design template with AI',{exact:true}).click();
 await page.getByLabel('Describe the template you need…').fill('Improve title');
 await page.getByRole('button',{name:'Send',exact:true}).click();
 await expect(page.getByText('Proposal pending application')).toBeVisible();
 await page.getByLabel('Title',{exact:true}).first().fill('New manual title');
 stopAutoConfirm(page);page.removeAllListeners('dialog');await page.getByRole('button',{name:'Apply to draft'}).click();
 await expect(page.locator('dialog.confirmation-dialog')).toContainText('You edited the template');
 await answerConfirmation(page,'dismiss');
 await expect(page.getByLabel('Title',{exact:true}).first()).toHaveValue('New manual title');expect(writes).toHaveLength(0);
});

test('template dictation preserves typed text and requires explicit sending',async({page})=>{
 await page.addInitScript(()=>{
   (window as any).SpeechRecognition=class {
     onresult:any;onend:any;onerror:any;
     start(){(window as any).__recognition=this;}
     stop(){this.onend?.();}
     abort(){this.onend?.();}
   };
 });
 const writes=await setup(page);await page.goto('./proposalTemplates');
 await page.getByText('Design template with AI',{exact:true}).click();
 const input=page.getByLabel('Describe the template you need…');
 await input.fill('My existing text');
 await page.getByRole('button',{name:'Dictate message',exact:true}).click();
 await page.evaluate(()=>(window as any).__recognition.onresult({results:[[{transcript:'and spoken words'}]]}));
 await expect(input).toHaveValue('My existing text and spoken words');
 await expect(page.getByRole('button',{name:'Send',exact:true})).toBeDisabled();
 await page.getByRole('button',{name:'Stop dictation',exact:true}).click();
 await expect(page.getByRole('button',{name:'Send',exact:true})).toBeEnabled();
 await expect(page.getByText('Proposal pending application')).toHaveCount(0);
 expect(writes).toHaveLength(0);
});


test('dictation denial and late callbacks preserve the editable draft', async ({page}) => {
 await page.addInitScript(() => {
  (window as any).SpeechRecognition = class {
   onresult:any; onend:any; onerror:any;
   start(){ (window as any).__recognition = this; }
   stop(){ this.onend?.(); }
   abort(){ this.onend?.(); }
  };
 });
 const writes = await setup(page); await page.goto('./proposalTemplates');
 await page.getByText('Design template with AI', {exact:true}).click();
 const input = page.getByLabel('Describe the template you need…');
 await input.fill('Keep my draft');
 const dictate = page.getByRole('button', {name:'Dictate message',exact:true});
 await dictate.click();
 await page.evaluate(() => (window as any).__recognition.onerror({error:'not-allowed'}));
 await expect(page.getByText('Allow microphone access in your browser to dictate.')).toBeVisible();
 await expect(input).toHaveValue('Keep my draft');
 await expect(page.getByRole('button',{name:'Send',exact:true})).toBeEnabled();
 await dictate.click();
 await input.fill('Manually revised draft');
 await page.evaluate(() => (window as any).__recognition.onresult({results:[[{transcript:'late speech'}]]}));
 await expect(input).toHaveValue('Manually revised draft');
 await expect(dictate).toBeVisible();
 expect(writes).toHaveLength(0);
});
