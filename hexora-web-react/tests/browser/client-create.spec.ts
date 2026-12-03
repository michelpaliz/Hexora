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
test("client tabs preserve values and save Flutter fields, then enable location", async ({
  page,
}) => {
  const { writes } = await setup(page);
  await page.getByLabel("Name", { exact: true }).fill("Las Alondras");
  await page.getByLabel("Email", { exact: true }).fill("contact@example.com");
  await page.getByRole("checkbox", { name: /Invoices/ }).uncheck();
  await page.getByRole("switch", { name: "Active", exact: true }).click();
  await page.screenshot({ path: test.info().outputPath("client-general.png") });
  await page.getByRole("tab", { name: "Location", exact: true }).click();
  await expect(
    page.getByText(
      "Save the client first to set up its location and geofence.",
    ),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Classification", exact: true }).click();
  await page
    .getByLabel("Customer type", { exact: true })
    .selectOption("community");
  await page
    .getByLabel("Property type", { exact: true })
    .selectOption("building");
  await page
    .getByLabel("Property relationship", { exact: true })
    .selectOption("administrator");
  await page.getByRole("tab", { name: "Billing", exact: true }).click();
  await page
    .getByRole("button", { name: "Copy name and contact", exact: true })
    .click();
  await page.getByLabel("Tax ID", { exact: true }).fill("TAX-1");
  await page
    .getByLabel("Street address", { exact: true })
    .fill("Main street 1");
  await expect(
    page.getByLabel("Default document", { exact: true }),
  ).toHaveValue("receipt");
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page.getByRole("tab", { name: /^Create client or services/ }).click();
  await expect(page.getByLabel("Billing name", { exact: true })).toHaveValue(
    "Las Alondras",
  );
  page.once("dialog", (d) => d.accept());
  await page
    .getByRole("button", { name: "Review and create", exact: true })
    .click();
  await expect(page.getByText("Changes saved.", { exact: true })).toBeVisible();
  expect(writes[0].body).toMatchObject({
    groupId: "g",
    name: "Las Alondras",
    isActive: false,
    documentTypes: ["receipt"],
    customerType: "community",
    billing: {
      legalName: "Las Alondras",
      taxId: "TAX-1",
      addressStreet: "Main street 1",
      email: "contact@example.com",
      documentType: "receipt",
    },
  });
  await expect(
    page.getByRole("button", { name: "Review and create", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("tab", { name: "Location", exact: true }).click();
  await page.getByLabel("Latitude", { exact: true }).fill("38.8");
  await page.getByLabel("Longitude", { exact: true }).fill("-0.1");
  await page.getByLabel("Radius (10–1,000 metres)", { exact: true }).fill("75");
  page.once("dialog", (d) => d.accept());
  await page
    .getByRole("button", { name: "Save location", exact: true })
    .click();
  await expect(page.getByText("Changes saved.", { exact: true })).toBeVisible();
  expect(writes.filter((w) => w.path === "/api/clients")).toHaveLength(1);
  expect(writes[1].body).toMatchObject({
    latitude: 38.8,
    longitude: -0.1,
    radiusMeters: 75,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("photo retry retains created ID and never creates a duplicate", async ({
  page,
}) => {
  const { writes, flags } = await setup(page);
  flags.failPhoto = true;
  await page.getByLabel("Name", { exact: true }).fill("Client");
  await page.getByLabel("Client photo", { exact: true }).setInputFiles({
    name: "avatar.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==",
      "base64",
    ),
  });
  page.once("dialog", (d) => d.accept());
  await page
    .getByRole("button", { name: "Review and create", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("already created");
  flags.failPhoto = false;
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Retry photo", exact: true }).click();
  await expect(page.getByText("Photo saved", { exact: true })).toBeVisible();
  expect(writes.map((w) => w.path)).toEqual([
    "/api/clients",
    "/api/clients/c/image",
    "/api/clients/c/image",
  ]);
});
test("validation, uncertain writes, and read-only routes prevent duplicate creation", async ({
  page,
}) => {
  const { writes, flags } = await setup(page);
  await page
    .getByRole("button", { name: "Review and create", exact: true })
    .click();
  await expect(page.getByRole("alert")).toBeVisible();
  expect(writes).toHaveLength(0);
  await page.getByLabel("Name", { exact: true }).fill("Retained client");
  flags.failCreate = true;
  page.once("dialog", (d) => d.accept());
  await page
    .getByRole("button", { name: "Review and create", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("Uncertain result");
  await expect(
    page.getByRole("button", { name: "Review and create", exact: true }),
  ).toBeDisabled();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue(
    "Retained client",
  );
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

test("client tabs support keyboard navigation and Spanish dark mode", async ({
  page,
}) => {
  await setup(page);
  await page.getByLabel("Name", { exact: true }).fill("Cliente de prueba");
  await page.getByRole("tab", { name: "General", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("tab", { name: "Location", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("End");
  await expect(
    page.getByRole("tab", { name: "Billing", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Home");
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
  await expect(page.getByLabel("Nombre", { exact: true })).toHaveValue(
    "Cliente de prueba",
  );
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.screenshot({
    path: test.info().outputPath("client-spanish-dark.png"),
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
