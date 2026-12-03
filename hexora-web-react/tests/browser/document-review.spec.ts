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

async function setup(
  page: Page,
  kind: "invoice" | "receipt" | "quotation" = "invoice",
) {
  const path =
    kind === "invoice"
      ? "invoices"
      : kind === "receipt"
        ? "receipts"
        : "presupuestos";
  const number =
    kind === "invoice"
      ? "invoiceNumber"
      : kind === "receipt"
        ? "receiptNumber"
        : "presupuestoNumber";
  const writes: any[] = [];
  const reads: string[] = [];
  let doc: any = {
    _id: "d1",
    groupId: "g1",
    clientId: "c1",
    clientName: "Client One",
    [number]: "417-26",
    status: "draft",
    issueDate: "2026-12-02",
    currency: "EUR",
    updatedAt: "2026-12-02T10:00:00Z",
    total: kind === "receipt" ? 120 : 145.2,
    totals: {
      subtotal: 120,
      taxTotal: kind === "receipt" ? 0 : 25.2,
      total: kind === "receipt" ? 120 : 145.2,
    },
    [kind === "receipt" ? "lines" : "blocks"]: [
      {
        type: "item",
        blockId: "line1",
        description: "Maintenance",
        conceptItems: ["Maintenance"],
        quantity: 2,
        qty: 2,
        unitPrice: 60,
        taxRate: 21,
        discountRate: 0,
        unit: "unit",
      },
    ],
  };
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const endpoint = new URL(route.request().url()).pathname.replace(
      "/api",
      "",
    );
    const method = route.request().method();
    let data: unknown = {};
    if (endpoint === "/auth/profile") data = { _id: "u1", userName: "tester" };
    else if (endpoint === "/users/me/preferences")
      data = { locale: "en", navigationDisplayMode: "iconsOnly" };
    else if (endpoint === "/groups/user/tester")
      data = [{ _id: "g1", name: "One" }];
    else if (endpoint.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: true },
      };
    else if (endpoint === "/clients/c1")
      data = { _id: "c1", groupId: "g1", name: "Client One", isActive: true };
    else if (endpoint === "/clients") data = [];
    else if (
      endpoint === `/${path}/group/g1` ||
      (kind === "receipt" && endpoint === "/receipts")
    )
      data = [doc];
    else if (endpoint === `/${path}/d1` && method === "GET") data = doc;
    else if (
      endpoint === `/${path}/d1/draft` ||
      (endpoint === `/${path}/d1` && method === "PATCH")
    ) {
      writes.push(route.request().postDataJSON());
      doc = {
        ...doc,
        ...route.request().postDataJSON(),
        updatedAt: "2026-12-02T12:00:00Z",
      };
      data = doc;
    } else if (endpoint.includes("/pdf")) {
      reads.push(endpoint);
      return route.fulfill({
        contentType: "application/pdf",
        body: fixturePdf(),
      });
    } else if (endpoint.includes("/history"))
      data = {
        invoiceId: "d1",
        receiptId: "d1",
        presupuestoId: "d1",
        history: [],
      };
    await route.fulfill({ json: data });
  });
  page.on("dialog", (d) => d.accept());
  await page.goto("./" + (kind === "receipt" ? "receipts" : path));
  if (kind === "invoice") await page.getByRole("button", { name: "Drafts", exact: true }).click();
  await page
    .getByRole("button", {
      name: kind === "receipt" ? "417-26 Client One" : "417-26",
      exact: true,
    })
    .click();
  await page
    .locator(".document-drawer")
    .getByRole("button", { name: "Edit document", exact: true })
    .click();
  return { writes, reads };
}
for (const kind of ["invoice", "receipt", "quotation"] as const) {
  test(`${kind}: shared review, responsive PDF and direct editing preserve document`, async ({
    page,
  }, info) => {
    const { writes, reads } = await setup(page, kind);
    const editor = page.locator(".document-editor");
    await editor.getByRole("button", { name: /Review/ }).click();
    const review = editor.locator(".document-review-layout");
    await expect(review.locator(".review-info-grid")).toContainText("Dec");
    await expect(review.locator(".review-concept strong")).toHaveText(
      "Maintenance",
    );
    await expect(review.locator(".review-concept p")).toHaveCount(0);
    if ((await review.boundingBox())!.width < 960) {
      await expect(
        review.getByRole("tab", { name: "PDF", exact: true }),
      ).toBeVisible();
      await review.getByRole("tab", { name: "PDF", exact: true }).click();
      await expect(review.locator(".review-summary")).toBeHidden();
    } else {
      await expect(
        review.getByRole("tab", { name: "PDF", exact: true }),
      ).toBeHidden();
      const left = await review.locator(".review-summary").boundingBox(),
        right = await review.locator(".review-preview").boundingBox();
      expect(right!.x).toBeGreaterThan(left!.x + left!.width);
    }
    await expect(
      review.locator(".hexora-pdf-page canvas").first(),
    ).toBeVisible();
    expect(reads).toContain(
      `/${kind === "quotation" ? "presupuestos" : kind === "receipt" ? "receipts" : "invoices"}/d1/pdf/preview`,
    );
    expect(writes).toHaveLength(0);
    await expect(review.locator(".pdf-preview-title")).toContainText("PDF preview");
    await expect(review.locator(".pdf-preview-draft")).toHaveText("Draft");
    await expect(review.getByRole("button", { name: "Refresh PDF", exact: true })).toBeVisible();
    await expect.poll(() => review.locator(".hexora-pdf-scroll").evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await review.getByRole("button", { name: "Expand preview", exact: true }).click();
    await expect(page.locator(".hexora-pdf:popover-open .pdf-preview-header")).toBeVisible();
    await page.getByRole("button", { name: "Restore preview", exact: true }).click();
    await expect(page.locator(".hexora-pdf:popover-open")).toHaveCount(0);
    expect(writes).toHaveLength(0);
    await page.screenshot({
      path: `/tmp/hexora-review-${kind}-${info.project.name}.png`,
      fullPage: true,
    });
    if ((await review.boundingBox())!.width < 960)
      await review.getByRole("tab", { name: "Summary", exact: true }).click();
    await review
      .getByRole("button", { name: "Edit lines", exact: true })
      .click();
    await expect(review).toHaveCount(0);
    expect(writes).toHaveLength(0);
  });
}
test("dirty invoice hides stale PDF and requires explicit save before preview", async ({
  page,
}) => {
  const { writes, reads } = await setup(page);
  await page.getByRole("button", { name: "Edit 1", exact: true }).click();
  await page
    .getByLabel("Description 1", { exact: true })
    .fill("Updated service");
  await page
    .locator(".invoice-steps")
    .getByRole("button", { name: /Review/ })
    .click();
  const review = page.locator(".document-review-layout");
  if (await review.getByRole("tab", { name: "PDF", exact: true }).isVisible())
    await review.getByRole("tab", { name: "PDF", exact: true }).click();
  await expect(
    review.getByRole("button", { name: "Save draft and preview" }),
  ).toBeVisible();
  await expect(review.locator(".hexora-pdf-viewer")).toHaveCount(0);
  expect(writes).toHaveLength(0);
  expect(reads).toHaveLength(0);
  await review.getByRole("button", { name: "Save draft and preview" }).click();
  await expect(review.locator(".hexora-pdf-page canvas").first()).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(writes[0].blocks[0].description).toBe("Updated service");
});

test("review responds to editor width inside a wide desktop workspace", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "desktop",
    "Desktop container-width regression",
  );
  const { writes } = await setup(page);
  await page
    .locator(".invoice-steps")
    .getByRole("button", { name: /Review/ })
    .click();
  const review = page.locator(".document-review-layout");
  await expect(
    review.getByRole("tab", { name: "PDF", exact: true }),
  ).toBeHidden();
  await review.evaluate((element) => {
    element.style.width = "650px";
    element.style.maxWidth = "100%";
  });
  await expect(
    review.getByRole("tab", { name: "PDF", exact: true }),
  ).toBeVisible();
  await review.getByRole("tab", { name: "PDF", exact: true }).click();
  await expect(review.locator(".hexora-pdf-page canvas").first()).toBeVisible();
  await review.getByRole("button", {name: "Zoom in", exact:true}).click();
  const zoom = await review.locator(".hexora-pdf-toolbar > span").last().textContent();
  const viewer = await review.locator(".hexora-pdf").elementHandle();
  await review.getByRole("tab", { name: "Summary", exact: true }).click();
  await review.getByRole("tab", { name: "PDF", exact: true }).click();
  expect(await viewer!.evaluate((element) => element.isConnected)).toBe(true);
  await expect(review.locator(".hexora-pdf-toolbar > span").last()).toHaveText(zoom!);
  expect(writes).toHaveLength(0);
});


test('saved draft can be saved again without creating or issuing another document', async ({page}) => {
 const {writes} = await setup(page);
 const mutations: string[]=[];
 page.on('request', request=>{if(['POST','PATCH','DELETE'].includes(request.method()))mutations.push(new URL(request.url()).pathname);});
 const editor=page.locator('.document-editor');
 await editor.locator('.invoice-steps').getByRole('button',{name:/Review/}).click();
 const save=editor.locator('.document-review-footer').getByRole('button',{name:'Save draft',exact:true});
 await expect(save).toBeEnabled();
 await save.click();
 await expect(editor.locator('.review-save-state')).toHaveText('Document saved and verified on the server.');
 expect(writes).toHaveLength(1);
 expect(mutations).toEqual(['/api/invoices/d1/draft']);
 await expect(editor.locator('.document-review-layout')).toBeVisible();
 await expect(save).toBeEnabled();
});
