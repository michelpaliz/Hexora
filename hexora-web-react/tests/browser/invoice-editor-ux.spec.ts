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

async function openLines(page: Page) {
  const editor = page.locator(".document-editor");
  await page.goto("./createInvoice");
  await editor.getByLabel("Client", { exact: true }).selectOption("c1");
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  await editor.getByRole("button", { name: "Continue", exact: true }).click();
  return editor;
}
test("concept hierarchy, financial estimates, contextual actions and saved mappings", async ({
  page,
}, info) => {
  const { writes, errors } = await setup(page);
  const editor = await openLines(page);
  await editor
    .getByLabel("Work concept 1", { exact: true })
    .fill("Shower wheel replacement");
  await editor
    .getByLabel("Description 1", { exact: true })
    .fill("Materials and installation");
  await editor.getByLabel("Property / unit 1", { exact: true }).fill("B30");
  await editor.getByLabel("Service date 1", { exact: true }).fill("2026-12-02");
  await editor.getByLabel("Quantity 1", { exact: true }).fill("2");
  await editor.getByLabel("Unit price 1", { exact: true }).fill("60");
  await editor.getByLabel("Discount (%) 1", { exact: true }).fill("10");
  await expect(editor.locator(".invoice-footer-amounts")).toContainText(
    "130.68",
  );
  await editor.getByRole("button", { name: "Edit 1", exact: true }).click();
  await expect(
    editor.getByLabel("Description 1", { exact: true }),
  ).toBeHidden();
  await expect(editor.locator(".invoice-item-title")).toContainText(
    "Shower wheel replacement",
  );
  await editor.getByLabel("Concept actions 1", { exact: true }).click();
  await editor.getByRole("button", { name: "Duplicate", exact: true }).click();
  await expect(editor.locator(".invoice-line-card")).toHaveCount(2);
  await editor.getByLabel("Concept actions 2", { exact: true }).click();
  await editor
    .getByRole("button", { name: "Exclude from total", exact: true })
    .click();
  await expect(editor.locator(".invoice-footer-amounts")).toContainText(
    "130.68",
  );
  await editor.getByRole("button", { name: "Edit 1", exact: true }).click();
  await page.screenshot({
    path: info.outputPath("invoice-editor-light.png"),
    fullPage: true,
  });
  await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
  await page.screenshot({
    path: info.outputPath("invoice-editor-dark.png"),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  page.once("dialog", (d) => d.accept());
  await editor.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(
    editor.getByText("Document saved and verified on the server.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(editor.locator(".review-financial")).toContainText(
    "Server confirmed",
  );
  await editor.getByRole("button", { name: "Previous", exact: true }).click();
  await expect(editor.locator(".invoice-draft-status")).toContainText("saved");
  expect(writes[0].body.blocks).toMatchObject([
    {
      conceptItems: ["Shower wheel replacement"],
      description: "Materials and installation",
      conceptTitle: "B30",
      serviceDate: "2026-12-02",
      qty: 2,
      unitPrice: 60,
      discountRate: 10,
    },
    { isBillable: false },
  ]);
  expect(writes[0].body).not.toHaveProperty("totals");
  expect(errors).toEqual([]);
});
test("group transfer and ungrouping preserve separate concept and property fields", async ({
  page,
}) => {
  await setup(page);
  const editor = await openLines(page);
  await editor.getByLabel("Work concept 1", { exact: true }).fill("Repair");
  await editor.getByLabel("Description 1", { exact: true }).fill("Keep detail");
  await editor
    .getByRole("button", { name: "New group", exact: true })
    .first()
    .click();
  const group = editor.locator(".invoice-group-form");
  await group.locator("select").selectOption("unit");
  await group.locator("input").fill("B30");
  await group.getByRole("button", { name: "Save", exact: true }).click();
  const membership = editor.getByLabel("Group 1", { exact: true });
  await membership.selectOption({ label: "B30" });
  await expect(
    editor.getByLabel("Property / unit 2", { exact: true }),
  ).toHaveValue("");
  await editor.getByLabel("Concept actions 2", { exact: true }).click();
  await editor
    .getByRole("button", { name: "Remove from group", exact: true })
    .click();
  await expect(
    editor.getByLabel("Work concept 2", { exact: true }),
  ).toHaveValue("Repair");
  await expect(editor.getByLabel("Description 2", { exact: true })).toHaveValue(
    "Keep detail",
  );
  await expect(
    editor.getByLabel("Property / unit 2", { exact: true }),
  ).toHaveValue("");
  await expect(editor.getByLabel("Group 2", { exact: true })).toHaveValue("");
});

test("keyboard reorder, drag ordering and compact help preserve editable data", async ({
  page,
}, info) => {
  await setup(page);
  const editor = await openLines(page);
  await editor.getByLabel("Work concept 1", { exact: true }).fill("First");
  await editor.getByRole("button", { name: "Item", exact: true }).click();
  await editor.getByLabel("Work concept 2", { exact: true }).fill("Second");
  await editor.getByLabel("Concept actions 2", { exact: true }).click();
  await editor.getByRole("button", { name: "Move up", exact: true }).click();
  await expect(editor.locator(".invoice-item-title strong").first()).toHaveText(
    "Second",
  );
  if (info.project.name === "desktop") {
    await editor.getByRole("button", { name: "Edit 1", exact: true }).click();
    await editor.getByRole("button", { name: "Edit 2", exact: true }).click();
    await editor
      .locator(".invoice-drag-handle")
      .first()
      .dragTo(editor.locator(".invoice-item-header").last());
    await expect(
      editor.locator(".invoice-item-title strong").first(),
    ).toHaveText("First");
  }
  await editor.getByLabel("Concept actions 1", { exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(
    editor.getByLabel("Concept actions 1", { exact: true }),
  ).toBeFocused();
  await editor.locator(".invoice-action-guide summary").click();
  await expect(editor.locator(".invoice-action-guide dd")).toHaveCount(18);
  await editor.locator(".invoice-action-guide summary").click();
  await editor.locator(".invoice-lines-summary").scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("invoice-footer.png") });
  const footer = await editor.locator(".invoice-lines-summary").boundingBox();
  const bar = await page.locator(".global-bottom-bar").boundingBox();
  expect(footer!.y + footer!.height <= bar!.y + 1 || footer!.y >= bar!.y + bar!.height - 1).toBe(true);
  await page.setViewportSize({ width: 320, height: 800 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});


test("independent groups save empty, inherit new items, move safely and preserve informational blocks",async({page},info)=>{
 const {writes,errors}=await setup(page);
 const editor=await openLines(page);
 async function create(kind:string,value:string){
  await editor.getByRole("button",{name:"New group",exact:true}).first().click();
  const form=editor.locator(".invoice-group-form");
  await form.locator("select").selectOption(kind);
  await form.locator("input").fill(value);
  await form.getByRole("button",{name:"Save",exact:true}).click();
 }
 await create("date","2026-10-19");await create("date","2026-10-20");
 await expect(editor.locator(".invoice-group-header")).toHaveCount(2);
 await expect(editor.locator(".invoice-line-card")).toHaveCount(0);
 await create("date","2026-10-19");
 await expect(editor.locator(".invoice-group-header")).toHaveCount(2);
 page.once("dialog",d=>d.accept());
 await editor.getByRole("button",{name:"Save draft",exact:true}).click();
 await expect.poll(()=>writes.length).toBe(1);
 expect(writes[0].body).toMatchObject({grouping:{mode:"explicit"},blocks:[{type:"section",groupValue:"2026-10-19"},{type:"section",groupValue:"2026-10-20"}]});
 await editor.getByRole("button",{name:"Previous",exact:true}).click();
 await editor.locator(".invoice-group-header").first().getByRole("button",{name:"Add line",exact:true}).click();
 await editor.getByLabel("Work concept 2",{exact:true}).fill("First group work");
 await expect(editor.getByLabel("Service date 2",{exact:true})).toHaveValue("2026-10-19");
 await editor.locator(".invoice-group-header").last().getByRole("button",{name:"Add line",exact:true}).click();
 await editor.getByLabel("Work concept 4",{exact:true}).fill("Second group work");
 await expect(editor.getByLabel("Service date 4",{exact:true})).toHaveValue("2026-10-20");
 await editor.locator(".invoice-group-header").first().getByRole("button",{expanded:true}).click();
 await expect(editor.getByLabel("Work concept 2",{exact:true})).toHaveCount(0);
 await expect(editor.getByLabel("Work concept 4",{exact:true})).toBeVisible();
 await editor.locator(".invoice-group-header").first().getByRole("button",{expanded:false}).first().click();
 await editor.getByLabel("Group 2",{exact:true}).selectOption({label:"2026-10-20"});
 await expect(editor.getByLabel("Service date 3",{exact:true})).toHaveValue("2026-10-19");
 await page.screenshot({path:info.outputPath("invoice-groups-populated.png"),fullPage:true});
 await editor.getByRole("button",{name:"Note",exact:true}).click();
 await editor.getByLabel("Note 5",{exact:true}).fill("Informational note");
 await editor.getByRole("button",{name:"Checklist",exact:true}).click();
 await editor.locator(".invoice-checklist-item input:not([type=checkbox])").fill("Completed task");
 await expect(editor.locator(".invoice-information-block input[type=number], .invoice-checklist-card input[type=number]")).toHaveCount(0);
 // Removing a populated group keeps all four member blocks and their values.
 await editor.locator(".invoice-group-header").last().getByRole("button",{name:/More actions/}).click();
 page.once("dialog",d=>d.accept());
 await page.getByRole("menuitem",{name:"Remove group",exact:true}).click();
 await expect(editor.locator(".invoice-line-card")).toHaveCount(2);
 await expect(editor.locator(".invoice-information-block")).toHaveCount(1);
 await expect(editor.locator(".invoice-checklist-card")).toHaveCount(1);
 await editor.locator(".invoice-group-header").first().getByRole("button",{name:/More actions/}).click();
 await page.getByRole("menuitem",{name:"Remove group",exact:true}).click();
 await expect(editor.locator(".invoice-group-header")).toHaveCount(0);
 page.once("dialog",d=>d.accept());
 await editor.getByRole("button",{name:"Save draft",exact:true}).click();
 await expect.poll(()=>writes.length).toBe(2);
 const blocks=writes[1].body.blocks as Record<string,unknown>[];
 expect(blocks.map(b=>b.type)).toEqual(["item","item","note","checklist"]);
 expect(blocks.every(b=>b.parentGroupId==null)).toBe(true);
 expect(blocks[0].serviceDate).toBe("2026-10-19");
 expect(new Set(blocks.map(b=>b.blockId)).size).toBe(4);
 expect(errors).toEqual([]);
 await page.screenshot({path:info.outputPath("invoice-groups.png"),fullPage:true});
});

test("unit inheritance and whole-group edits require confirmation, custom groups reuse titles",async({page})=>{
 await setup(page);const editor=await openLines(page);
 await editor.getByRole("button",{name:"New group",exact:true}).first().click();
 const group=editor.locator(".invoice-group-form");
 await group.locator("select").selectOption("unit");await group.locator("input").fill("B30");
 await group.getByRole("button",{name:"Save",exact:true}).click();
 await editor.locator(".invoice-group-header").getByRole("button",{name:"Add line",exact:true}).click();
 await editor.getByLabel("Work concept 2",{exact:true}).fill("Garden work");
 await expect(editor.getByLabel("Property / unit 2",{exact:true})).toHaveValue("B30");
 await editor.getByLabel("Unit price 2",{exact:true}).fill("100");
 await editor.locator(".invoice-group-header").getByRole("button",{name:/More actions/}).click();
 await page.getByRole("menuitem",{name:"Edit group",exact:true}).click();
 await group.locator("input").fill("B31");page.once("dialog",d=>d.dismiss());
 await group.getByRole("button",{name:"Save",exact:true}).click();
 await expect(editor.getByLabel("Property / unit 2",{exact:true})).toHaveValue("B30");
 page.once("dialog",d=>d.accept());await group.getByRole("button",{name:"Save",exact:true}).click();
 await expect(editor.getByLabel("Property / unit 2",{exact:true})).toHaveValue("B31");
 await expect(editor.getByLabel("Unit price 2",{exact:true})).toHaveValue("100");
 for(let i=0;i<2;i++){
  await editor.getByRole("button",{name:"New group",exact:true}).first().click();
  await group.locator("select").selectOption("custom");await group.locator("input").fill("Front garden");
  await group.getByRole("button",{name:"Save",exact:true}).click();
 }
 await expect(editor.locator(".invoice-group-header")).toHaveCount(2);
 await editor.getByLabel("Add content to",{exact:true}).selectOption("");
 await editor.getByRole("button",{name:"Item",exact:true}).click();
 await expect(editor.getByLabel("Group 4",{exact:true})).toHaveValue("");
 await expect(editor.getByLabel("Property / unit 4",{exact:true})).toHaveValue("");
});

test("derived date mode keeps temporary groups out of the saved block array",async({page})=>{
 const {writes}=await setup(page);const editor=await openLines(page);
 await editor.getByLabel("Structure",{exact:true}).selectOption("none");
 await editor.getByLabel("Work concept 1",{exact:true}).fill("Outside groups");
 await editor.getByLabel("Service date 1",{exact:true}).fill("2026-10-19");
 await expect(editor.locator(".invoice-group-header")).toHaveCount(0);
 await editor.getByLabel("Structure",{exact:true}).selectOption("date");
 await expect(editor.locator(".invoice-group-header")).toHaveCount(1);
 await editor.getByRole("button",{name:"Add another date group",exact:true}).click();
 const group=editor.locator(".invoice-group-form");
 await expect(group.locator("select")).toBeDisabled();
 await group.locator("input").fill("2026-10-20");
 await group.getByRole("button",{name:"Save",exact:true}).click();
 await expect(editor.locator(".invoice-group-header")).toHaveCount(2);
 await editor.locator(".invoice-group-header").last().getByRole("button",{name:"Add line",exact:true}).click();
 await editor.getByLabel("Work concept 4",{exact:true}).fill("Next day");
 await expect(editor.getByLabel("Service date 4",{exact:true})).toHaveValue("2026-10-20");
 page.once("dialog",d=>d.accept());await editor.getByRole("button",{name:"Save draft",exact:true}).click();
 await expect.poll(()=>writes.length).toBe(1);
 expect(writes[0].body.grouping).toEqual({mode:"date"});
 const blocks=writes[0].body.blocks as Record<string,unknown>[];
 expect(blocks.map(b=>b.type)).toEqual(["item","item"]);
 expect(blocks.every(b=>b.parentGroupId===undefined && b.uiDerivedMember===undefined && b.groupKind===undefined)).toBe(true);
});

for (const kind of kinds) test(`available workspace anchors ${kind.editor} actions across steps and resize`, async ({ page }, info) => {
  await setup(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`./${kind.editor}`);
  const editor = page.locator('.document-editor');
  await expect(editor).toBeVisible();
  const desktop = await page.evaluate(() => matchMedia('(min-width:1001px) and (pointer:fine)').matches);
  const assertFit = async () => {
    if (!desktop) return;
    await expect.poll(() => editor.evaluate(el => {
      const main = el.closest('.workspace-content')!, style = getComputedStyle(main);
      const footer = el.querySelector('.document-footer, .document-review-footer')!;
      return Math.abs(footer.getBoundingClientRect().bottom - (main.getBoundingClientRect().bottom - parseFloat(style.paddingBottom)));
    })).toBeLessThan(2);
    expect(await editor.evaluate(el => {
      const main = el.closest('.workspace-content')!;
      return main.scrollHeight - main.clientHeight;
    })).toBeLessThanOrEqual(1);
  };
  await assertFit();
  if (desktop) { await page.locator(".sidebar-header").click(); await assertFit(); }
  await editor.getByLabel('Client', { exact: true }).selectOption('c1');
  await editor.getByRole('button', { name: 'Continue', exact: true }).click();
  await assertFit();
  await page.setViewportSize({ width: 1440, height: 1100 });
  await assertFit();
  if (kind.editor === "createInvoice") {
    await editor.getByRole("button", { name: "Continue", exact: true }).click();
    await editor.getByRole("button", { name: "AI Chat", exact: true }).click();
    await assertFit();
    if (desktop) expect(await editor.locator('.invoice-ai-composer').evaluate(el =>
      el.getBoundingClientRect().bottom <= el.closest('.document-editor')!.querySelector('.document-footer')!.getBoundingClientRect().top + 1)).toBe(true);
  }
  await page.screenshot({ path: info.outputPath(`${kind.editor}-workspace.png`) });
  await page.setViewportSize({ width: 390, height: 740 });
  await editor.locator('.document-footer').scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
