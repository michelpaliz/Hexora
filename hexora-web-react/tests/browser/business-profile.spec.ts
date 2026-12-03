import { answerConfirmation } from './confirmation-test';
import { test, expect, type Page } from "@playwright/test";
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0AAAAABJRU5ErkJggg==",
  "base64",
);
/** The app-wide toast stack (transient feedback lives outside the card). */
const toasts = (page: Page) => page.getByRole("region", { name: "Notifications" });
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
    toasts(page).getByText("Changes saved", { exact: true }),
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
  const feedbackDecision1 = answerConfirmation(page, 'dismiss');
  await f.card.getByRole("button", { name: "Cancel", exact: true }).click();
  await feedbackDecision1;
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
    toasts(page).getByText("Changes saved", { exact: true }),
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
  await expect(toasts(page).getByText("Invoice logo updated", { exact: true })).toBeVisible();
  await expect(f.card.getByText("Image saved automatically")).toHaveCount(0);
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

test("fiscal tabs retain fields and saving never changes document design", async ({
  page,
}) => {
  const f = await setup(page);
  await f.card.getByRole("button", { name: "Edit fiscal details" }).click();
  const dialog = page.getByRole("dialog", { name: "Business fiscal settings" });
  await dialog.getByLabel("Legal name", { exact: true }).fill("New legal name");
  await dialog.getByRole("button", { name: "Payments & VAT", exact: true }).click();
  await expect(dialog.getByLabel("IBAN")).toHaveValue("ES123");
  // Appearance moved to Settings → Documents → Design.
  await expect(dialog.getByLabel("Document layout")).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "Open document design" })).toBeVisible();
  await dialog.getByRole("button", { name: "Region", exact: true }).click();
  await dialog.getByLabel("Document language").selectOption("en");
  await dialog.getByRole("button", { name: "General", exact: true }).click();
  await expect(dialog.getByLabel("Legal name", { exact: true })).toHaveValue(
    "New legal name",
  );
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toHaveCount(0);
  expect(f.writes.map((write) => write.path)).toEqual(["/api/billing-profiles"]);
  expect(f.profile()).toMatchObject({
    legalName: "New legal name",
    invoiceLayout: "modern",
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
  const feedbackDecision2 = answerConfirmation(page, 'accept');
  await f.card.getByRole("button", { name: "Reload saved data" }).click();
  await feedbackDecision2;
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
  const feedbackDecision3 = answerConfirmation(page, 'dismiss');
  await page.getByRole("combobox", { name: "Business", exact: true }).selectOption("g2");
  await feedbackDecision3;
  await expect(f.card.getByLabel("Business name", { exact: true })).toHaveValue("Only first business");
  const feedbackDecision4 = answerConfirmation(page, 'accept');
  await page.getByRole("combobox", { name: "Business", exact: true }).selectOption("g2");
  await feedbackDecision4;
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
  await expect(toasts(page).getByText("Changes saved", { exact: true })).toBeVisible();
});


test("logo upload shows loading then confirmed success and syncs the preview", async ({ page }) => {
  const f = await setup(page);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/billing-profiles/group/g1/logo/upload", async (route) => {
    await gate;
    await route.fallback();
  });
  await f.card.locator('input[aria-label="Upload invoice logo"]').setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: png });
  const stack = toasts(page);
  await expect(stack.getByText("Updating logo", { exact: true })).toBeVisible();
  await expect(stack.getByText("Saving the new image…")).toBeVisible();
  // Success is never shown before the server confirms.
  await expect(stack.getByText("Invoice logo updated", { exact: true })).toHaveCount(0);
  release();
  await expect(stack.getByText("Invoice logo updated", { exact: true })).toBeVisible();
  // The loading toast was updated in place, not stacked.
  await expect(stack.locator(".toast")).toHaveCount(1);
  await expect(f.card.locator(".business-logo-row img")).toHaveAttribute("src", /new-logo\.png/);
  // Announced politely, without moving focus.
  await expect(page.locator('[aria-live="polite"]')).toContainText("Invoice logo updated");
  // Success auto-dismisses after ~3.5 s.
  await expect(stack.locator(".toast")).toHaveCount(0, { timeout: 6000 });
});

test("failed business image keeps the saved image, offers a safe retry, then syncs the selector", async ({ page }, info) => {
  const f = await setup(page);
  let failPut = true;
  await page.route("https://fixture.blob.core.windows.net/media/**", async (route) => {
    if (route.request().method() === "PUT" && failPut) return route.fulfill({ status: 503 });
    return route.fallback();
  });
  await f.card.locator('input[aria-label="Upload business image"]').setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: png });
  const stack = toasts(page);
  const error = stack.locator('.toast[data-kind="error"]');
  await expect(error).toContainText("Couldn't update the image");
  await expect(error).toContainText("Check your connection and try again.");
  await expect(page.locator('[aria-live="assertive"]')).toContainText("Couldn't update the image");
  expect(f.group().photoUrl).toBe("");
  expect(f.writes.some((w) => w.path === "/api/groups/g1/photo")).toBe(false);
  // Errors persist until handled.
  await page.waitForTimeout(4500);
  await expect(error).toBeVisible();
  await page.screenshot({ path: info.outputPath("toast-error.png") });
  failPut = false;
  await error.getByRole("button", { name: "Retry" }).click();
  await expect(stack.getByText("Business image updated", { exact: true })).toBeVisible();
  await expect(stack.locator(".toast")).toHaveCount(1);
  expect(f.group().photoUrl).toContain("groups/g1/photo.png");
  // The business selector reflects the new image without a reload.
  await expect(page.locator('.global-bottom-bar img[src*="groups/g1/photo.png"]').first()).toBeAttached();
});

test("uncertain logo failure never offers a blind retry", async ({ page }) => {
  const f = await setup(page);
  f.fail("/api/billing-profiles/group/g1/logo/upload", true);
  await f.card.locator('input[aria-label="Upload invoice logo"]').setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: png });
  const error = toasts(page).locator('.toast[data-kind="error"]');
  await expect(error).toContainText("Couldn't update the logo");
  await expect(error).toContainText("Reload saved data before trying again");
  await expect(error.getByRole("button", { name: "Retry" })).toHaveCount(0);
  await expect(error.getByRole("button", { name: "Reload saved data" })).toBeVisible();
  await expect(toasts(page).getByText("Invoice logo updated")).toHaveCount(0);
  expect(f.writes.filter((w) => w.path.endsWith("/logo/upload"))).toHaveLength(1);
});

test("toasts stay compact, cap at three, deduplicate and dismiss by keyboard", async ({ page }, info) => {
  await setup(page);
  // Drive the app's own toast module (same Vite module instance as the app).
  await page.evaluate(async (path) => {
    const { toast } = await import(/* @vite-ignore */ path);
    toast.error("One", { key: "same" });
    toast.error("One again", { key: "same" });
    toast.warning("Two");
    toast.info("Three");
    toast.error("Four");
  }, "/hexora-react/src/components/toast/toast.ts");
  const stack = toasts(page);
  await expect(stack.locator(".toast")).toHaveCount(3);
  await expect(stack.getByText("One", { exact: true })).toHaveCount(0);
  await expect(stack.getByText("One again", { exact: true })).toHaveCount(0); // oldest retired
  await expect(stack.getByText("Four", { exact: true })).toBeVisible();
  const box = (await stack.locator(".toast").last().boundingBox())!;
  const viewport = page.viewportSize()!;
  if (info.project.name === "desktop") {
    expect(box.width).toBeGreaterThanOrEqual(300);
    expect(box.width).toBeLessThanOrEqual(360);
    expect(viewport.width - (box.x + box.width)).toBeLessThan(40); // bottom-right
  } else {
    expect(Math.abs(box.x + box.width / 2 - viewport.width / 2)).toBeLessThan(4); // centred
  }
  // Stays clear of the bottom workspace bar.
  const bar = await page.locator(".global-bottom-bar").boundingBox();
  if (bar && bar.y > viewport.height / 2) expect(box.y + box.height).toBeLessThanOrEqual(bar.y);
  const close = stack.getByRole("button", { name: "Dismiss notification" }).last();
  await close.focus();
  await page.keyboard.press("Enter");
  await expect(stack.getByText("Four", { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('Preferences links to document design instead of opening the fiscal modal', async ({page}) => {
  const f = await setup(page);
  await page.goto('./settings');
  await expect(page.locator('.document-design-preferences')).toHaveCount(0);
  await page.getByRole('button',{name:'Document design'}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('tab',{name:'Design',exact:true})).toHaveAttribute('aria-selected','true');
  await expect(page.locator('section.document-design')).toContainText('These settings are shared');
  expect(f.writes.filter(w=>w.path==='/api/billing-profiles')).toHaveLength(0);
});

test('document design preserves billing permissions', async ({page}) => {
  const f = await setup(page,{role:'admin',bill:false});
  await page.goto('./settings');
  await expect(page.locator('.settings-page')).toBeVisible();
  await expect(page.getByRole('button',{name:'Document design'})).toHaveCount(0);
  await page.getByRole('tab',{name:'Documents',exact:true}).click();
  await expect(page.getByRole('tab',{name:'Design'})).toHaveCount(0);
  await expect(page.locator('section.document-design')).toHaveCount(0);
  expect(f.writes).toHaveLength(0);
});
