import { test, expect, type Page } from "@playwright/test";
import { answerConfirmation } from "./confirmation-test";
const errors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const found: string[] = [];
  errors.set(page, found);
  page.on("pageerror", (e) => found.push(e.message));
});
test.afterEach(({ page }) => {
  expect(errors.get(page)).toEqual([]);
});
async function setup(page: Page, readOnly = false, spanish = false) {
  const writes: any[] = [];
  const state = {
    failure: 0,
    abort: false,
    conflict: false,
    wrongScope: false,
    client: {
      id: "c",
      groupId: "g",
      name: "Client Azahar",
      isActive: true,
      contact: { email: "contact@example.com", phone: "123" },
      billing: {
        legalName: "Azahar SL",
        taxId: "B123",
        email: "billing@example.com",
        documentType: "receipt",
      },
      documentTypes: ["receipt"],
      pdfAlias: "Alias",
      customerType: "company",
      meta: { preserve: true },
      serviceLocation: { label: "Preserve" },
      updatedAt: "2026-12-03T10:00:00Z",
    },
  };
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u", "g");
  });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown;
    if (path === "/api/auth/profile") data = { id: "u", userName: "tester" };
    else if (path === "/api/groups/user/tester")
      data = [{ id: "g", name: "One" }];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: "g",
        currentUserRole: readOnly ? "member" : "owner",
        permissions: { canViewAllData: true, canManageBilling: !readOnly },
      };
    else if (path === "/api/users/me/preferences")
      data = {
        locale: spanish ? "es" : "en",
        themeMode: spanish ? "dark" : "light",
        navigationDisplayMode: "iconsOnly",
      };
    else if (path === "/api/clients") data = [state.client];
    else if (path === "/api/clients/c") {
      if (route.request().method() === "PATCH") {
        const body = route.request().postDataJSON();
        writes.push(body);
        if (state.abort) return route.abort();
        if (state.failure)
          return route.fulfill({
            status: state.failure,
            json: { error: "Rejected" },
          });
        state.client = {
          ...state.client,
          ...body,
          contact: { ...state.client.contact, ...body.contact },
          billing: { ...state.client.billing, ...body.billing },
        };
      }
      data = {
        ...state.client,
        ...(state.conflict ? { name: "Changed elsewhere" } : {}),
        ...(state.wrongScope ? { groupId: "other" } : {}),
      };
    } else return route.fulfill({ status: 404, json: {} });
    return route.fulfill({ json: data });
  });
  await page.goto("./clients");
  await page
    .getByRole("button", { name: "Client Azahar", exact: true })
    .click();
  return { writes, state };
}
async function edit(page: Page) {
  await page.getByRole("button", { name: "Edit client", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Edit client", exact: true });
  await expect(dialog.getByLabel("Client name", { exact: true })).toHaveValue(
    "Client Azahar",
  );
  return dialog;
}
test("edit client saves same ID, updates list and preserves unrelated fields", async ({
  page,
}) => {
  const { writes, state } = await setup(page);
  const dialog = await edit(page);
  await expect(dialog.getByLabel("Allowed documents")).toHaveValue("receipts");
  await expect(dialog.getByLabel("Billing email")).toHaveValue(
    "billing@example.com",
  );
  await dialog
    .getByLabel("Client name", { exact: true })
    .fill("Updated Azahar");
  await dialog.getByLabel("Email", { exact: true }).fill("");
  await dialog.getByLabel("Tax ID", { exact: true }).fill("");
  await dialog.getByRole("button", { name: "Save changes" }).dblclick();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Updated Azahar", exact: true }),
  ).toBeVisible();
  expect(writes).toEqual([
    {
      name: "Updated Azahar",
      contact: { email: "" },
      billing: { taxId: null },
    },
  ]);
  expect(state.client.meta).toEqual({ preserve: true });
  expect(state.client.serviceLocation.label).toBe("Preserve");
  expect(state.client.documentTypes).toEqual(["receipt"]);
});
test("unchanged and reverted edits do not save; cancelled discard retains input", async ({
  page,
}) => {
  const { writes } = await setup(page);
  const d = await edit(page);
  const save = d.getByRole("button", { name: "Save changes" });
  await expect(save).toBeDisabled();
  await d.getByLabel("Client name", { exact: true }).fill("Changed");
  await expect(save).toBeEnabled();
  await d.getByLabel("Client name", { exact: true }).fill("Client Azahar");
  await expect(save).toBeDisabled();
  await d.getByLabel("Client name", { exact: true }).fill("Keep me");
  await d.getByRole("button", { name: "Cancel", exact: true }).click();
  await answerConfirmation(page, "dismiss");
  await expect(d.getByLabel("Client name", { exact: true })).toHaveValue(
    "Keep me",
  );
  await d.getByRole("button", { name: "Cancel", exact: true }).click();
  await answerConfirmation(page, "accept");
  await expect(d).toHaveCount(0);
  expect(writes).toHaveLength(0);
});
test("known rejection preserves input and safely retries", async ({ page }) => {
  const { writes, state } = await setup(page);
  state.failure = 422;
  const d = await edit(page);
  await d.getByLabel("Client name", { exact: true }).fill("Retained");
  await d.getByRole("button", { name: "Save changes" }).click();
  await expect(d.getByRole("alert")).toContainText("Could not save");
  await expect(d.getByLabel("Client name", { exact: true })).toHaveValue(
    "Retained",
  );
  state.failure = 0;
  await d.getByRole("button", { name: "Save changes" }).click();
  await expect(d).toHaveCount(0);
  expect(writes).toHaveLength(2);
});
test("uncertain saves stay locked after reopening until explicit server reload", async ({
  page,
}) => {
  const { writes, state } = await setup(page);
  state.abort = true;
  let d = await edit(page);
  await d.getByLabel("Client name", { exact: true }).fill("Retained");
  await d.getByRole("button", { name: "Save changes" }).click();
  await expect(d.getByRole("alert")).toContainText("could not be confirmed");
  await expect(d.getByRole("button", { name: "Save changes" })).toBeDisabled();
  await d.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Edit client", exact: true }).click();
  d = page.getByRole("dialog", { name: "Edit client", exact: true });
  await expect(d.getByLabel("Client name", { exact: true })).toHaveValue(
    "Retained",
  );
  await expect(d.getByRole("button", { name: "Save changes" })).toBeDisabled();
  await d.getByRole("button", { name: "Load saved version" }).click();
  await answerConfirmation(page, "accept");
  await expect(d.getByLabel("Client name", { exact: true })).toHaveValue(
    "Client Azahar",
  );
  expect(writes).toHaveLength(1);
});
test("stale server values block overwrite and retain local input", async ({
  page,
}) => {
  const { writes, state } = await setup(page);
  const d = await edit(page);
  await d.getByLabel("Client name", { exact: true }).fill("Local change");
  state.conflict = true;
  await d.getByRole("button", { name: "Save changes" }).click();
  await expect(d.getByRole("alert")).toContainText("client has changed");
  expect(writes).toHaveLength(0);
  await expect(d.getByLabel("Client name", { exact: true })).toHaveValue(
    "Local change",
  );
});
test("read-only clients have no edit action", async ({ page }) => {
  await setup(page, true);
  await expect(
    page.getByRole("button", { name: "Edit client", exact: true }),
  ).toHaveCount(0);
});
test("mismatched detail response cannot become editable", async ({ page }) => {
  const { state, writes } = await setup(page);
  state.wrongScope = true;
  await page.getByRole("button", { name: "Edit client", exact: true }).click();
  const d = page.getByRole("dialog", { name: "Edit client", exact: true });
  await expect(d.getByLabel("Client name", { exact: true })).toHaveCount(0);
  await expect(d.getByRole("button", { name: "Save changes" })).toBeDisabled();
  expect(writes).toHaveLength(0);
});
test("responsive editor keeps actions accessible at every phone width", async ({
  page,
}) => {
  await setup(page);
  const d = await edit(page);
  for (const width of [320, 360, 375, 390, 414, 430]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(
      d.getByRole("button", { name: "Save changes" }),
    ).toBeInViewport();
    expect(await d.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
    await d.getByLabel("Client name", { exact: true }).fill("Responsive");
  }
  await page.screenshot({
    path: test.info().outputPath("client-edit-mobile.png"),
  });
});

test("Spanish dark editor keeps keyboard discard and document preferences", async ({
  page,
}) => {
  const { writes } = await setup(page, false, true);
  await page
    .getByRole("button", { name: "Editar cliente", exact: true })
    .click();
  const d = page.getByRole("dialog", { name: "Editar cliente", exact: true });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await d.getByLabel("Documentos permitidos").selectOption("both");
  await d.getByLabel("Documento predeterminado").selectOption("invoice");
  await page.keyboard.press("Escape");
  await answerConfirmation(page, "dismiss");
  await expect(d.getByLabel("Documento predeterminado")).toHaveValue("invoice");
  await d.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(d).toHaveCount(0);
  expect(writes).toEqual([
    {
      documentTypes: ["invoice", "receipt"],
      billing: { documentType: "invoice" },
    },
  ]);
});
