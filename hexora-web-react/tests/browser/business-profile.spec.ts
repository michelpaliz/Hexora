import { test, expect, type Page } from "@playwright/test";
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0AAAAABJRU5ErkJggg==",
  "base64",
);
async function setup(
  page: Page,
  options: {
    role?: string;
    bill?: boolean;
    missing?: boolean;
    es?: boolean;
  } = {},
) {
  let group = {
    _id: "g1",
    name: "Garden business",
    description: "Garden care",
    photoUrl: "",
    userRoles: { u1: options.role || "owner" },
    userIds: ["u1"],
    businessSector: "gardening_maintenance",
    businessActivities: ["Pools"],
    businessHours: { timezone: "Europe/Madrid" },
  };
  let profile: Record<string, unknown> | null = options.missing
    ? null
    : {
        groupId: "g1",
        legalName: "Garden SL",
        taxId: "B12345678",
        addressStreet: "Main 5",
        addressCity: "Denia",
        addressProvince: "Alicante",
        addressPostalCode: "03700",
        addressCountry: "España",
        website: "https://garden.example/",
        email: "old@garden.example",
        logoUrl: "https://fixture.blob.core.windows.net/logo.png",
        currency: "EUR",
        vatRate: 0,
        language: "es",
        invoiceLayout: "modern",
        invoiceAccentColor: "#224466",
        documentFontFamily: "Lato",
        documentFontScale: 1.1,
        iban: "ES123",
      };
  const writes: { path: string; body: Record<string, unknown> }[] = [];
  let fail = "",
    uncertain = false;
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route(
    "https://fixture.blob.core.windows.net/**",
    async (route) => {
      if (route.request().method() === "PUT") {
        expect(route.request().headers().authorization).toBeUndefined();
        writes.push({ path: "blob-upload", body: {} });
        return route.fulfill({ status: 201 });
      }
      return route.fulfill({ contentType: "image/png", body: png });
    },
  );
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname,
      method = route.request().method();
    if (method !== "GET") {
      const multipart = route
        .request()
        .headers()
        ["content-type"]?.includes("multipart");
      const body = multipart ? {} : route.request().postDataJSON() || {};
      writes.push({ path, body });
      if (path === fail)
        return route.fulfill({
          status: uncertain ? 500 : 422,
          json: { message: "fixture failure" },
        });
      if (path === "/api/groups/g1") {
        group = { ...group, ...body };
        return route.fulfill({ json: group });
      }
      if (path === "/api/billing-profiles") {
        profile = { ...profile, ...body };
        return route.fulfill({ json: profile });
      }
      if (path.endsWith("/website")) {
        profile = { ...profile, ...body };
        return route.fulfill({ json: profile });
      }
      if (path.endsWith("/logo/upload")) {
        profile = {
          ...profile,
          logoUrl: "https://fixture.blob.core.windows.net/new-logo.png",
        };
        return route.fulfill({ json: profile });
      }
      if (path.endsWith("/upload-sas"))
        return route.fulfill({
          json: {
            uploadUrl:
              "https://fixture.blob.core.windows.net/media/groups/g1/photo.png?sig=fixture",
            blobName: "groups/g1/photo.png",
          },
        });
      if (path.endsWith("/photo")) {
        group = {
          ...group,
          photoUrl:
            "https://fixture.blob.core.windows.net/media/groups/g1/photo.png",
        };
        return route.fulfill({ json: group });
      }
      if (path.endsWith("/invoice-design/preview"))
        return route.fulfill({ status: 503, json: {} });
    }
    let data: unknown;
    if (path === "/api/auth/profile")
      data = { _id: "u1", userName: "tester", name: "Tester" };
    else if (path === "/api/users/me/preferences")
      data = {
        locale: options.es ? "es" : "en",
        themeMode: options.es ? "dark" : "light",
        navigationDisplayMode: "iconsOnly",
      };
    else if (path === "/api/groups/user/tester")
      data = [group, { _id: "g2", name: "Other business" }];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: path.split("/")[3],
        currentUserRole: options.role || "owner",
        permissions: {
          canViewAllData: true,
          canManageBilling: options.bill !== false,
        },
      };
    else if (path === "/api/groups/g1") data = group;
    else if (path === "/api/billing-profiles/group/g1") {
      if (!profile) return route.fulfill({ status: 404, json: {} });
      data = profile;
    } else if (
      path.startsWith("/api/invoices/group/") ||
      path === "/api/clients"
    )
      data = [];
    else return route.fulfill({ status: 404, json: {} });
    return route.fulfill({ json: data });
  });
  await page.goto("./home");
  await page.locator("#home-tab-business").click();
  const card = page.locator("#home-business");
  await expect(card).toBeVisible();
  return {
    card,
    writes,
    fail: (path: string, unknown = false) => {
      fail = path;
      uncertain = unknown;
    },
    profile: () => profile,
    group: () => group,
  };
}

test("native quick edit preserves canonical business and billing fields, with recoverable partial failure", async ({
  page,
}) => {
  const f = await setup(page);
  await f.card
    .getByRole("button", { name: "Edit profile", exact: true })
    .click();
  await f.card
    .getByLabel("Business name", { exact: true })
    .fill("Updated garden");
  await f.card.getByLabel("Contact email").fill("new@garden.example");
  f.fail("/api/billing-profiles");
  await f.card.getByRole("button", { name: "Save changes" }).click();
  await expect(f.card.getByText(/Could not save/)).toBeVisible();
  expect(f.group().name).toBe("Updated garden");
  expect(f.group().businessSector).toBe("gardening_maintenance");
  await expect(f.card.getByLabel("Contact email")).toHaveValue(
    "new@garden.example",
  );
  f.fail("");
  await f.card.getByRole("button", { name: "Save changes" }).click();
  await expect(
    f.card.getByText("Changes saved", { exact: true }),
  ).toBeVisible();
  expect(f.profile()).toMatchObject({
    email: "new@garden.example",
    vatRate: 0,
    invoiceLayout: "modern",
    documentFontFamily: "Lato",
    documentFontScale: 1.1,
    iban: "ES123",
  });
  expect(
    f.writes.filter((write) => write.path === "/api/groups/g1"),
  ).toHaveLength(1);
});

test("website-only saves use PATCH, drafts survive navigation and cancellation asks before discard", async ({
  page,
}) => {
  const f = await setup(page);
  await f.card
    .getByRole("button", { name: "Edit profile", exact: true })
    .click();
  await f.card.getByLabel("Website", { exact: true }).fill("new.example");
  page.once("dialog", (dialog) => dialog.dismiss());
  await f.card.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(f.card.getByLabel("Website", { exact: true })).toHaveValue(
    "new.example",
  );
  expect(f.writes).toHaveLength(0);
  await page
    .getByRole("button", { name: "Calendar", exact: true })
    .first()
    .click();
  await page.goBack();
  await expect(f.card.getByLabel("Website", { exact: true })).toHaveValue(
    "new.example",
  );
  await f.card.getByRole("button", { name: "Save changes" }).click();
  await expect(
    f.card.getByText("Changes saved", { exact: true }),
  ).toBeVisible();
  expect(f.writes).toEqual([
    {
      path: "/api/billing-profiles/group/g1/website",
      body: { website: "https://new.example/" },
    },
  ]);
});

test("separate image uploads validate files and retain text drafts", async ({
  page,
}) => {
  const f = await setup(page);
  await f.card
    .getByRole("button", { name: "Edit profile", exact: true })
    .click();
  await f.card
    .getByLabel("Business name", { exact: true })
    .fill("Unsaved name");
  await f.card
    .locator('input[aria-label="Upload invoice logo"]')
    .setInputFiles({
      name: "fake.png",
      mimeType: "image/png",
      buffer: Buffer.from("not an image"),
    });
  await expect(f.card.getByText(/Choose a PNG or JPG/)).toBeVisible();
  expect(f.writes).toHaveLength(0);
  await f.card
    .locator('input[aria-label="Upload invoice logo"]')
    .setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: png });
  await expect(f.card.getByText("Image saved automatically")).toBeVisible();
  await expect(f.card.getByLabel("Business name", { exact: true })).toHaveValue(
    "Unsaved name",
  );
  expect(f.group().photoUrl).toBe("");
  await f.card
    .locator('input[aria-label="Upload business image"]')
    .setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: png });
  await expect.poll(() => f.group().photoUrl).toContain("groups/g1/photo.png");
  expect(f.profile()?.logoUrl).toContain("new-logo.png");
  await expect(f.card.getByLabel("Business name", { exact: true })).toHaveValue(
    "Unsaved name",
  );
});

test("fiscal tabs retain fields and preview failures do not save or change historical defaults", async ({
  page,
}) => {
  const f = await setup(page);
  await f.card.getByRole("button", { name: "Edit fiscal details" }).click();
  const dialog = page.getByRole("dialog", { name: "Business fiscal settings" });
  await dialog.getByLabel("Legal name", { exact: true }).fill("New legal name");
  await dialog.getByRole("button", { name: "Documents", exact: true }).click();
  await dialog.getByLabel("Document layout").selectOption("compact");
  await dialog.getByRole("button", { name: "Preview document design" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  expect(f.writes.map((write) => write.path)).toEqual([
    "/api/billing-profiles/group/g1/invoice-design/preview",
  ]);
  await dialog.getByRole("button", { name: "Region", exact: true }).click();
  await dialog.getByLabel("Document language").selectOption("en");
  await dialog.getByRole("button", { name: "General", exact: true }).click();
  await expect(dialog.getByLabel("Legal name", { exact: true })).toHaveValue(
    "New legal name",
  );
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toHaveCount(0);
  expect(f.profile()).toMatchObject({
    legalName: "New legal name",
    invoiceLayout: "compact",
    language: "en",
    iban: "ES123",
    vatRate: 0,
  });
});

test("missing fiscal profile can be created, with setup status derived only from saved data", async ({
  page,
}) => {
  const f = await setup(page, { missing: true });
  await expect(
    f.card.getByText("Setup incomplete", { exact: true }),
  ).toBeVisible();
  await f.card.getByRole("button", { name: "Set up fiscal details" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Legal name", { exact: true }).fill("New legal");
  await dialog.getByLabel("Tax ID", { exact: true }).fill("B12345678");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(
    f.card.getByText("Needs attention", { exact: true }),
  ).toBeVisible();
  expect(f.profile()).toMatchObject({
    groupId: "g1",
    legalName: "New legal",
    taxId: "B12345678",
    vatRate: 21,
  });
});

test("uncertain saves block duplicates until authoritative reload", async ({
  page,
}) => {
  const f = await setup(page);
  f.fail("/api/groups/g1", true);
  await f.card
    .getByRole("button", { name: "Edit profile", exact: true })
    .click();
  await f.card
    .getByLabel("Business name", { exact: true })
    .fill("Pending name");
  await f.card.getByRole("button", { name: "Save changes" }).click();
  await expect(
    f.card.getByRole("button", { name: "Save changes" }),
  ).toBeDisabled();
  await expect(
    f.card.getByText(/save result could not be verified/),
  ).toBeVisible();
  expect(f.writes).toHaveLength(1);
  page.once("dialog", (dialog) => dialog.accept());
  await f.card.getByRole("button", { name: "Reload saved data" }).click();
  await expect(
    f.card.getByRole("button", { name: "Edit profile", exact: true }),
  ).toBeEnabled();
});

test("business-admin and billing permissions are independent", async ({
  page,
}) => {
  const f = await setup(page, { role: "admin", bill: false });
  await expect(
    f.card.getByRole("button", { name: "Edit profile", exact: true }),
  ).toBeVisible();
  await expect(
    f.card.getByRole("button", { name: "Edit fiscal details" }),
  ).toHaveCount(0);
  await expect(
    f.card.getByRole("button", { name: "Change invoice logo" }),
  ).toHaveCount(0);
  await f.card
    .getByRole("button", { name: "Edit profile", exact: true })
    .click();
  await expect(f.card.getByLabel("Contact email")).toBeDisabled();
  expect(f.writes).toHaveLength(0);
});

test("read-only users see saved data without editing controls", async ({
  page,
}) => {
  const f = await setup(page, { role: "member", bill: false });
  await expect(f.card.getByText("Garden SL", { exact: true })).toBeVisible();
  await expect(
    f.card.getByRole("button", {
      name: /Edit profile|Edit fiscal|Change business|Change invoice|Configure business/,
    }),
  ).toHaveCount(0);
});

test("Spanish dark card and fiscal form fit phone tablet and desktop", async ({
  page,
}) => {
  const f = await setup(page, { es: true });
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(
      f.card.getByRole("button", { name: "Editar perfil", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await f.card.getByRole("button", { name: "Editar datos fiscales" }).click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("button", { name: "Guardar cambios" }),
    ).toBeVisible();
    expect(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();
  }
  await f.card.screenshot({
    path: test.info().outputPath("business-profile-dark.png"),
  });
});


test("business switch confirms dirty edits and never carries them into another business", async ({ page }) => {
  const f = await setup(page);
  await f.card.getByRole("button", { name: "Edit profile", exact: true }).click();
  await f.card.getByLabel("Business name", { exact: true }).fill("Only first business");
  await page.locator("#home-tab-summary").click();
  await page.locator("#home-tab-business").click();
  await expect(f.card.getByLabel("Business name", { exact: true })).toHaveValue("Only first business");
  page.once("dialog", dialog => dialog.dismiss());
  await page.getByRole("combobox", { name: "Business", exact: true }).selectOption("g2");
  await expect(f.card.getByLabel("Business name", { exact: true })).toHaveValue("Only first business");
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("combobox", { name: "Business", exact: true }).selectOption("g2");
  await expect(page.locator("#home-tab-summary")).toHaveAttribute("aria-selected", "true");
  await page.locator("#home-tab-business").click();
  await expect(f.card.getByRole("heading", { name: "Other business", exact: true })).toBeVisible();
  await expect(f.card.getByLabel("Business name", { exact: true })).toHaveCount(0);
  await expect(f.card.getByText("Garden SL", { exact: true })).toHaveCount(0);
  expect(f.writes).toHaveLength(0);
});

test("stale fiscal data is not overwritten and reload remains accessible", async ({ page }) => {
  const f = await setup(page);
  await f.card.getByRole("button", { name: "Edit profile", exact: true }).click();
  await f.card.getByLabel("Contact email").fill("local@example.com");
  await page.route("**/api/billing-profiles/group/g1", route => route.fulfill({ json: { ...f.profile(), email: "elsewhere@example.com" } }));
  await f.card.getByRole("button", { name: "Save changes" }).click();
  await expect(f.card.getByText(/Saved data changed/)).toBeVisible();
  await expect(f.card.getByRole("button", { name: "Reload saved data" })).toBeVisible();
  expect(f.writes).toHaveLength(0);
});

test("a delayed save prevents duplicate submissions and locks editing", async ({ page }) => {
  const f = await setup(page);
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let count = 0;
  await page.route("**/api/billing-profiles/group/g1/website", async route => {
    count++;
    await gate;
    await route.fulfill({ json: { ...f.profile(), website: "https://new.example/" } });
  });
  await f.card.getByRole("button", { name: "Edit profile", exact: true }).click();
  await f.card.getByLabel("Website", { exact: true }).fill("new.example");
  await f.card.getByRole("button", { name: "Save changes" }).click();
  await expect(f.card.getByLabel("Website", { exact: true })).toBeDisabled();
  await expect(page.locator("#home-tab-summary")).toBeDisabled();
  await expect.poll(() => count).toBe(1);
  await f.card.locator("form").evaluate(form => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  expect(count).toBe(1);
  release();
  await expect(f.card.getByText("Changes saved", { exact: true })).toBeVisible();
});
