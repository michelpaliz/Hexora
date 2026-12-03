import { test, expect, type Page } from "@playwright/test";
async function setup(page: Page, mode = "success", locale = "en") {
  const writes: unknown[] = [];
  let created = false;
  await page.addInitScript(() =>
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    ),
  );
  const business = {
    _id: "new-group",
    ownerId: "u1",
    name: "Garden",
    userRoles: { u1: "owner" },
  };
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/auth/profile")
      return route.fulfill({
        json: { _id: "u1", userName: "tester", name: "Test" },
      });
    if (path === "/api/users/me/preferences")
      return route.fulfill({
        json: {
          locale,
          themeMode: "light",
          navigationDisplayMode: "iconsOnly",
        },
      });
    if (path === "/api/groups/user/tester")
      return route.fulfill({ json: created ? [business] : [] });
    if (path === "/api/groups" && route.request().method() === "POST") {
      writes.push(route.request().postDataJSON());
      if (mode === "unknown") return route.fulfill({ status: 503, json: {} });
      if (mode === "denied") return route.fulfill({ status: 403, json: {} });
      created = true;
      return route.fulfill({ status: 201, json: business });
    }
    if (path.includes("/upload-sas"))
      return route.fulfill({ status: 503, json: {} });
    if (path.endsWith("/permissions"))
      return route.fulfill({
        json: {
          groupId: "new-group",
          currentUserRole: "owner",
          permissions: { canViewAllData: true, canManageBilling: true },
        },
      });
    return route.fulfill({ status: 404, json: {} });
  });
  await page.goto("./businesses");
  await page
    .getByRole("button", {
      name: locale === "es" ? "Crear grupo" : "Create group",
      exact: true,
    })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  return writes;
}
async function fillForm(page: Page) {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Form mode", exact: true }).click();
  for (const [label, value] of [
    ["Group name", "Garden"],
    ["Legal name", "Garden Ltd"],
    ["Tax ID / VAT number", "VAT1"],
    ["Street address", "Main street"],
    ["City", "Madrid"],
    ["Postal code", "28001"],
  ])
    await dialog.getByLabel(label, { exact: false }).fill(value);
  return dialog;
}
test("conversation validates, edits answers, conditions activities and retains a draft", async ({
  page,
}) => {
  const writes = await setup(page);
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("required");
  await dialog.getByLabel("Group name", { exact: false }).fill("Garden");
  await dialog.getByRole("button", { name: "Continue", exact: true }).click();
  await dialog
    .getByRole("button", { name: "Gardening and maintenance", exact: true })
    .click();
  await dialog.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    dialog.getByLabel("Activities separated by commas"),
  ).toBeVisible();
  await dialog.getByLabel("Activities separated by commas").fill("Pools");
  await dialog.getByRole("button", { name: /Edit: What does/ }).click();
  await dialog.getByRole("button", { name: "Skip", exact: true }).click();
  await expect(dialog.getByLabel("Description", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "Create group", exact: true }).click();
  await expect(dialog.getByLabel("Group name", { exact: false })).toHaveValue(
    "Garden",
  );
  expect(writes).toHaveLength(0);
});
test("form mode requires review, preserves existing payload and creates exactly once", async ({
  page,
}, info) => {
  const writes = await setup(page);
  const dialog = await fillForm(page);
  const box = await dialog.boundingBox();
  expect(
    Math.abs(box!.x + box!.width / 2 - page.viewportSize()!.width / 2),
  ).toBeLessThan(2);
  await dialog
    .getByRole("button", { name: "Add invitation", exact: true })
    .click();
  await dialog.getByLabel("Invitation email 1").fill("member@example.com");
  await dialog.getByRole("button", { name: "Review", exact: true }).click();
  await expect(
    dialog.getByRole("heading", { name: "Does everything look right?" }),
  ).toBeVisible();
  expect(writes).toHaveLength(0);
  await page.screenshot({ path: info.outputPath("group-review.png") });
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await dialog
    .getByRole("button", { name: "Confirm and create group", exact: true })
    .click();
  await expect(
    dialog.getByRole("heading", { name: "Group created: Garden" }),
  ).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(writes[0]).toMatchObject({
    ownerId: "u1",
    billingProfile: { taxId: "VAT1", currency: "EUR", vatRate: 21 },
    invitations: [{ email: "member@example.com", role: "member" }],
  });
  await dialog.getByRole("button", { name: "Open group", exact: true }).click();
  await expect(page.locator(".app-shell")).toBeVisible();
});
test("uncertain creation survives reload and blocks another POST", async ({
  page,
}) => {
  const writes = await setup(page, "unknown");
  const dialog = await fillForm(page);
  await dialog.getByRole("button", { name: "Review", exact: true }).click();
  await dialog
    .getByRole("button", { name: "Confirm and create group", exact: true })
    .click();
  await expect(dialog.getByText(/Creation needs verification/)).toBeVisible();
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: "Create group", exact: true }).click();
  await expect(
    dialog.getByRole("button", { name: "Continue", exact: true }),
  ).toBeDisabled();
  expect(writes).toHaveLength(1);
});
test("logo failure keeps created identity and retries without recreating the group", async ({
  page,
}) => {
  const writes = await setup(page);
  const dialog = await fillForm(page);
  await dialog.getByLabel("Logo (optional)").setInputFiles({
    name: "logo.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nWQAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await dialog.getByRole("button", { name: "Review", exact: true }).click();
  await dialog
    .getByRole("button", { name: "Confirm and create group", exact: true })
    .click();
  await expect(dialog.getByRole("alert")).toContainText("group is created");
  await dialog
    .getByRole("button", { name: "Retry image", exact: true })
    .click();
  await expect(
    dialog.getByRole("button", { name: "Retry image", exact: true }),
  ).toBeEnabled();
  expect(writes).toHaveLength(1);
});
test("Spanish narrow setup is usable and required legal details cannot be skipped", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await setup(page, "success", "es");
  const dialog = page.getByRole("dialog");
  await dialog
    .getByRole("button", { name: "Modo formulario", exact: true })
    .click();
  await dialog.getByRole("button", { name: "Revisar", exact: true }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog.locator("input").first()).toBeFocused();
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
  await page.screenshot({ path: info.outputPath("group-dark-320.png") });
});
test("another signed-in account does not inherit the previous account's draft", async ({
  page,
}) => {
  const writes = await setup(page);
  await page.getByLabel("Group name", { exact: false }).fill("Private draft");
  await page.keyboard.press("Escape");
  await page.route("**/api/auth/profile", (route) =>
    route.fulfill({ json: { _id: "u2", userName: "second", name: "Second" } }),
  );
  await page.route("**/api/groups/user/second", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.reload();
  await page.getByRole("button", { name: "Create group", exact: true }).click();
  await expect(page.getByLabel("Group name", { exact: false })).toHaveValue("");
  expect(writes).toHaveLength(0);
});
test("a definite permission rejection keeps the answers editable", async ({
  page,
}) => {
  const writes = await setup(page, "denied");
  const dialog = await fillForm(page);
  await dialog.getByRole("button", { name: "Review", exact: true }).click();
  await dialog
    .getByRole("button", { name: "Confirm and create group", exact: true })
    .click();
  await expect(dialog.getByRole("alert")).toContainText("permissions");
  await dialog.getByRole("button", { name: /Edit:.*call/ }).click();
  await expect(dialog.getByLabel("Group name", { exact: false })).toHaveValue(
    "Garden",
  );
  await expect(dialog.getByLabel("Group name", { exact: false })).toBeEnabled();
  expect(writes).toHaveLength(1);
});
