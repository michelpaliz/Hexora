import { answerConfirmation } from './confirmation-test';
import { test, expect, type Page } from "@playwright/test";
async function setup(page: Page, readOnly = false) {
  const writes: { path: string; body: any }[] = [];
  const flags = { failCreate: false, failPhoto: false };
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u", "g");
  });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const mutation = route.request().method() !== "GET";
    if (mutation)
      writes.push({
        path,
        body: path.endsWith("/image")
          ? "multipart"
          : route.request().postDataJSON(),
      });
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
        locale: "en",
        themeMode: "light",
        navigationDisplayMode: "iconsOnly",
      };
    else if (path === "/api/clients" && mutation) {
      if (flags.failCreate) return route.fulfill({ status: 500, json: {} });
      data = { id: "c", groupId: "g", ...route.request().postDataJSON() };
    } else if (path === "/api/clients/c/image") {
      if (flags.failPhoto) return route.fulfill({ status: 500, json: {} });
      data = { id: "c", groupId: "g", name: "Client", imageVersion: 1 };
    } else if (path === "/api/clients/c/service-location")
      data = {
        client: {
          id: "c",
          groupId: "g",
          serviceLocation: route.request().postDataJSON(),
        },
      };
    else return route.fulfill({ status: 404, json: {} });
    await route.fulfill({ json: data });
  });
  await page.goto("./createClientService");
  return { writes, flags };
}
const noOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
/** Users select the visible option label; the radio itself is visually hidden. */
const chooseDocuments = async (page: Page, name: string) => {
  await page.locator("label.client-doc-option", { hasText: name }).click();
  await expect(page.getByRole("radio", { name })).toBeChecked();
};
const reviewAndCreate = async (page: Page) => {
  await page
    .getByRole("button", { name: "Review and create", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Review and create client" });
  await expect(dialog).toBeVisible();
  return dialog;
};

test("unified form keeps values across sections and modes, reviews, creates, then offers location", async ({
  page,
}, info) => {
  const { writes } = await setup(page);
  // Optional sections start collapsed; location is explained, not a tab.
  await expect(page.locator(".client-create-page [role='tab']")).toHaveCount(0);
  await expect(page.getByLabel("Tax ID", { exact: true })).toBeHidden();
  await expect(
    page.getByText(
      "The service location and geofence are set up after creating the client.",
    ),
  ).toBeVisible();
  await page.getByLabel("Client name", { exact: true }).fill("Las Alondras");
  await page.getByLabel("Email", { exact: true }).fill("contact@example.com");
  await chooseDocuments(page, "Receipts");
  await expect(page.getByText("Receipts will be the default document.")).toBeVisible();
  await page.getByRole("switch", { name: "Active", exact: true }).click();
  await page.screenshot({ path: info.outputPath("client-general.png") });

  await page.getByRole("button", { name: /Classification/ }).click();
  await expect(
    page.getByLabel("Customer type", { exact: true }).locator("option").first(),
  ).toHaveText("Select customer type");
  await page.getByLabel("Customer type", { exact: true }).selectOption("community");
  await page.getByLabel("Property type", { exact: true }).selectOption("building");
  await page
    .getByLabel("Property relationship", { exact: true })
    .selectOption("administrator");

  // Receipts-only keeps billing data (receipts print it) under an adapted title.
  await page.getByRole("button", { name: /Receipt details/ }).click();
  await page.getByRole("button", { name: "Use general details" }).click();
  await expect(page.getByLabel("Billing name", { exact: true })).toHaveValue(
    "Las Alondras",
  );
  await page.getByLabel("Tax ID", { exact: true }).fill("TAX-1");
  await page.getByLabel("Street address", { exact: true }).fill("Main street 1");
  // Copy never overwrites an independent billing name.
  await page.getByLabel("Billing name", { exact: true }).fill("Alondras S.L.");
  await expect(page.getByRole("button", { name: "Use general details" })).toBeDisabled();

  // Switching modes preserves billing data and the chosen default.
  await chooseDocuments(page, "Both");
  await expect(page.getByLabel("Default document", { exact: true })).toHaveValue(
    "receipt",
  );
  await chooseDocuments(page, "Receipts");
  await expect(page.getByLabel("Tax ID", { exact: true })).toHaveValue("TAX-1");
  await page.screenshot({ path: info.outputPath("client-expanded.png"), fullPage: true });

  // Draft and expansion survive leaving the workspace tab.
  await page.getByLabel("Open tabs", { exact: true }).click();
  await page.locator(".history-popover").getByRole("button", { name: "Home", exact: true }).click();
  await page.getByLabel("Open tabs", { exact: true }).click();
  await page.locator(".history-popover").getByRole("button", { name: /^Create client or services/ }).click();
  await expect(page.getByLabel("Billing name", { exact: true })).toHaveValue(
    "Alondras S.L.",
  );

  let dialog = await reviewAndCreate(page);
  await expect(dialog).toContainText("Las Alondras");
  await expect(dialog).toContainText("TAX-1");
  await expect(dialog).toContainText("Owners association");
  await expect(dialog).toContainText("Inactive");
  await page.screenshot({ path: info.outputPath("client-review.png") });
  await dialog.getByRole("button", { name: "Edit: Classification" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel("Customer type", { exact: true })).toBeFocused();
  expect(writes).toHaveLength(0);

  dialog = await reviewAndCreate(page);
  await dialog.getByRole("button", { name: "Create client", exact: true }).click();
  await expect(page.getByRole("region", { name: "Notifications" }).getByText("Client created successfully", { exact: true })).toBeVisible();
  expect(writes[0].body).toMatchObject({
    groupId: "g",
    name: "Las Alondras",
    isActive: false,
    documentTypes: ["receipt"],
    customerType: "community",
    propertyType: "building",
    propertyRelationship: "administrator",
    billing: {
      legalName: "Alondras S.L.",
      taxId: "TAX-1",
      addressStreet: "Main street 1",
      email: "contact@example.com",
      documentType: "receipt",
    },
  });
  await expect(
    page.getByRole("button", { name: "Review and create", exact: true }),
  ).toHaveCount(0);

  // Location is offered after creation and can be configured or skipped.
  await expect(page.getByRole("button", { name: "Skip for now" })).toBeVisible();
  await page.getByRole("button", { name: "Set up location" }).click();
  await expect(page.getByLabel("Service address", { exact: true })).toBeFocused();
  await page.getByLabel("Latitude", { exact: true }).fill("38.8");
  await page.getByLabel("Longitude", { exact: true }).fill("-0.1");
  await page.getByLabel("Radius (10–1,000 metres)", { exact: true }).fill("75");
  const feedbackDecision1 = answerConfirmation(page, 'accept');
  await page.getByRole("button", { name: "Save location", exact: true }).click();
  await feedbackDecision1;
  await expect(page.getByRole("region", { name: "Notifications" }).getByText("Location saved", { exact: true })).toBeVisible();
  expect(writes.filter((w) => w.path === "/api/clients")).toHaveLength(1);
  expect(writes[1].body).toMatchObject({
    latitude: 38.8,
    longitude: -0.1,
    radiusMeters: 75,
  });
  expect(await noOverflow(page)).toBe(true);
});

test("location step can be skipped after creation", async ({ page }) => {
  const { writes } = await setup(page);
  await page.getByLabel("Client name", { exact: true }).fill("Skip Co");
  const dialog = await reviewAndCreate(page);
  await dialog.getByRole("button", { name: "Create client", exact: true }).click();
  await page.getByRole("button", { name: "Skip for now" }).click();
  await expect(page.getByRole("button", { name: "Skip for now" })).toHaveCount(0);
  await expect(page.getByLabel("Latitude", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Set up location" })).toBeVisible();
  expect(writes.map((w) => w.path)).toEqual(["/api/clients"]);
});

test("photo retry retains created ID and never creates a duplicate", async ({
  page,
}) => {
  const { writes, flags } = await setup(page);
  flags.failPhoto = true;
  await page.getByLabel("Client name", { exact: true }).fill("Client");
  await page.getByLabel("Client photo", { exact: true }).setInputFiles({
    name: "avatar.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==",
      "base64",
    ),
  });
  const dialog = await reviewAndCreate(page);
  await expect(dialog).toContainText("avatar.png");
  await dialog.getByRole("button", { name: "Create client", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("already created");
  flags.failPhoto = false;
  const feedbackDecision2 = answerConfirmation(page, 'accept');
  await page.getByRole("button", { name: "Retry photo", exact: true }).click();
  await feedbackDecision2;
  await expect(page.getByText("Photo saved", { exact: true })).toBeVisible();
  expect(writes.map((w) => w.path)).toEqual([
    "/api/clients",
    "/api/clients/c/image",
    "/api/clients/c/image",
  ]);
});

test("validation expands and focuses invalid fields; uncertain writes block duplicates", async ({
  page,
}) => {
  const { writes, flags } = await setup(page);
  await page
    .getByRole("button", { name: "Review and create", exact: true })
    .click();
  await expect(page.getByRole("alert")).toBeVisible();
  const name = page.getByLabel("Client name", { exact: true });
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  expect(writes).toHaveLength(0);

  // An error inside a collapsed advanced section expands it and takes focus.
  await name.fill("Retained client");
  await page.getByRole("button", { name: /Billing details/ }).click();
  await page.getByRole("button", { name: /More options/ }).click();
  await page.getByLabel("Billing email", { exact: true }).fill("not-an-email");
  await page.getByRole("button", { name: /More options/ }).click();
  await page.getByRole("button", { name: /Billing details/ }).click();
  await expect(page.getByLabel("Billing email", { exact: true })).toBeHidden();
  await page
    .getByRole("button", { name: "Review and create", exact: true })
    .click();
  const billingEmail = page.getByLabel("Billing email", { exact: true });
  await expect(billingEmail).toBeVisible();
  await expect(billingEmail).toBeFocused();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await billingEmail.fill("billing@example.com");

  flags.failCreate = true;
  const dialog = await reviewAndCreate(page);
  await dialog.getByRole("button", { name: "Create client", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Uncertain result");
  await expect(
    page.getByRole("button", { name: "Review and create", exact: true }),
  ).toBeDisabled();
  await expect(name).toHaveValue("Retained client");
  await expect(billingEmail).toHaveValue("billing@example.com");
  expect(writes).toHaveLength(1);
});

test("read-only client form cannot save", async ({ page }) => {
  const { writes } = await setup(page, true);
  await expect(
    page.getByText(
      "You do not have permission to view data for this business.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Review and create", exact: true }),
  ).toHaveCount(0);
  expect(writes).toHaveLength(0);
});

test("sections and document options work by keyboard, in Spanish dark mode and at 320px", async ({
  page,
}, info) => {
  await setup(page);
  await page.getByLabel("Client name", { exact: true }).fill("Cliente de prueba");
  const billing = page.getByRole("button", { name: /Billing details/ });
  await billing.focus();
  await page.keyboard.press("Enter");
  await expect(billing).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Space");
  await expect(billing).toHaveAttribute("aria-expanded", "false");
  await page.getByRole("radio", { name: "Both" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("radio", { name: "Receipts" })).toBeChecked();
  if (!(await page.locator("#bottom-preferences").isVisible()))
    await page.getByRole("button", { name: "More actions", exact: true }).click();
  await page.locator("#bottom-preferences").click();
  await page
    .getByRole("dialog", { name: "Quick preferences" })
    .getByRole("button", { name: "Dark", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Quick preferences" })
    .getByRole("button", { name: "Español", exact: true })
    .click();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("heading", { name: "Crear cliente", exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Nombre del cliente", { exact: true })).toHaveValue(
    "Cliente de prueba",
  );
  await expect(page.getByRole("radio", { name: "Recibos" })).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: /Datos para recibos/ }).click();
  // Let the chevron rotation settle before capturing.
  await page.waitForTimeout(300);
  await page.screenshot({
    path: info.outputPath("client-spanish-dark.png"),
    fullPage: true,
  });
  for (const width of [320, 768]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await noOverflow(page)).toBe(true);
  }
  await page.screenshot({
    path: info.outputPath("client-320.png"),
    fullPage: true,
  });
});
