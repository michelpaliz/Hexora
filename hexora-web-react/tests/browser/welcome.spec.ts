import { test, expect, type Page } from "@playwright/test";

async function login(page: Page, empty = false, dark = false, photos = false) {
  const permissions: string[] = [];
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown;
    if (path === "/api/auth/login") data = { accessToken: "fixture-access", refreshToken: "fixture-refresh" };
    else if (path === "/api/auth/profile") data = { _id: "user1", userName: "test", name: "Alex", photoUrl: photos ? "https://photos.example/user.png" : null };
    else if (path === "/api/users/me/preferences") data = { locale: "en", themeMode: dark ? "dark" : "light", navigationDisplayMode: "iconsAndText" };
    else if (path === "/api/groups/user/test") data = empty ? [] : [{ _id: "business1", name: "One", description: "Garden maintenance, seasonal planting and landscaping for homes and businesses.", photoUrl: photos ? "https://photos.example/business.png" : null }, { _id: "business2", name: "Two", description: "Your team workspace for scheduling, documents and conversations.", photoUrl: photos ? "https://photos.example/missing.png" : null }];
    else if (path === "/api/announcements") data = { announcements: [{ title: "Published update", description: "An update from Hexora", publishedAt: "2026-11-27" }] };
    else if (path.endsWith("/permissions")) {
      permissions.push(path);
      data = { groupId: path.split("/")[3], currentUserRole: "owner", permissions: { canViewAllData: true, canManageBilling: true } };
    } else { await route.fulfill({ status: 404, json: { message: "Unexpected endpoint" } }); return; }
    await route.fulfill({ json: data });
  });
  await page.goto("./");
  await page.getByLabel("Email", { exact: true }).fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Select a business", exact: true })).toBeVisible();
  return permissions;
}

test("welcome requires explicit selection and supports search, favorites and return", async ({ page }) => {
  const permissions = await login(page);
  await expect(page.getByText("Published update")).toBeVisible();
  expect(permissions).toEqual([]);
  await page.locator(".welcome-search input").fill("Two");
  await expect(page.locator(".welcome-business-open")).toHaveCount(1);
  await page.locator(".welcome-star").click();
  await page.locator(".welcome-search input").clear();
  await page.getByRole("button", { name: "Favorites (1)" }).click();
  await expect(page.locator(".welcome-business-open")).toHaveAccessibleName("Two");
  await page.getByRole("button", { name: "Two", exact: true }).click();
  await expect(page.locator(".business-home")).toBeVisible();
  expect([...new Set(permissions)]).toEqual(["/api/groups/business2/permissions"]);
  if (await page.getByRole("button", {name:"More actions",exact:true}).isVisible()) await page.getByRole("button", {name:"More actions",exact:true}).click();
  await page.getByRole("button", { name: "Back to businesses", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Select a business", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "One", exact: true }).click();
  await expect(page.getByLabel("Business", { exact: true })).toHaveValue("business1");
});

test("welcome has localized dark empty state without horizontal overflow", async ({ page }) => {
  await login(page, true, true);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByLabel("Language", { exact: true }).selectOption("es");
  await expect(page.getByRole("heading", { name: "Selecciona un negocio", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("user and business photos render with safe fallbacks across business changes", async ({ page }) => {
  await page.route("https://photos.example/**", route => route.request().url().endsWith("missing.png")
    ? route.fulfill({ status:404, body:"missing" })
    : route.fulfill({contentType:"image/png", body:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0cUAAAAASUVORK5CYII=", "base64")}));
  await login(page, false, false, true);
  await expect(page.locator(".welcome-avatar img")).toBeVisible();
  await expect(page.locator(".welcome-avatar img")).toHaveJSProperty("naturalWidth", 1);
  await expect(page.getByRole("button", {name:"One", exact:true}).locator("img")).toBeVisible();
  await expect(page.getByRole("button", {name:"Two", exact:true}).locator(".welcome-business-icon svg")).toBeVisible();
  await page.getByRole("button", {name:"One", exact:true}).click();
  if (await page.getByRole("button", {name:"More actions",exact:true}).isVisible()) await page.getByRole("button", {name:"More actions",exact:true}).click();
  await expect(page.locator(".bottom-avatar img")).toBeVisible();
  await expect(page.locator(".bottom-business-photo img")).toBeVisible();
  await page.getByLabel("Business", {exact:true}).selectOption("business2");
  await expect(page.locator(".bottom-business-photo svg")).toBeVisible();
  await expect(page.locator(".bottom-business-photo img")).toHaveCount(0);
  await page.getByLabel("Business", {exact:true}).selectOption("business1");
  await expect(page.locator(".bottom-business-photo img")).toBeVisible();
  await page.locator(".bottom-avatar img").dispatchEvent("error");
  await expect(page.locator(".bottom-avatar")).toHaveText("A");
});


test("business picker offers clear search, recoverable favorites and keyboard selection", async ({page}) => {
  const permissions = await login(page);
  const picker = page.locator("#business-picker");
  await picker.getByRole("button", {name:"Favorites (0)"}).click();
  await expect(picker.getByText("Star a business to find it here.")).toBeVisible();
  await picker.getByRole("button", {name:"View all businesses"}).click();
  await picker.getByRole("textbox").fill("missing");
  await expect(picker.getByText("No matching businesses.")).toBeVisible();
  await picker.getByRole("button", {name:"Clear search",exact:true}).click();
  await expect(picker.getByRole("textbox")).toBeFocused();
  await expect(picker.locator(".welcome-business-open")).toHaveCount(2);
  await picker.getByRole("button", {name:"Add to favorites: One",exact:true}).click();
  await expect(picker.getByRole("button", {name:"Remove from favorites: One",exact:true})).toHaveAttribute("aria-pressed","true");
  expect(permissions).toEqual([]);
  await picker.screenshot({path:test.info().outputPath("business-picker-light.png")});
  await page.getByLabel("Language",{exact:true}).selectOption("es");
  await page.evaluate(()=>document.documentElement.setAttribute("data-theme","dark"));
  await expect(picker.getByRole("button", {name:"Quitar de favoritos: One",exact:true})).toBeVisible();
  await picker.screenshot({path:test.info().outputPath("business-picker-dark-es.png")});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const open = picker.getByRole("button",{name:"One",exact:true});
  await open.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".business-home")).toBeVisible();
  expect([...new Set(permissions)]).toEqual(["/api/groups/business1/permissions"]);
});

test("compact welcome keeps business selection first and unique actions accessible", async ({page}) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await login(page);
  await expect(page.locator(".welcome-promo")).toHaveCount(0);
  await expect(page.getByRole("link", {name:"My profile",exact:true})).toHaveCount(1);
  await expect(page.getByRole("link", {name:"My profile",exact:true})).toHaveAttribute("href", /#\/profile-details$/);
  expect(await page.locator(".welcome-primary > section").first().getAttribute("id")).toBe("business-picker");
  for(const width of [320,360,375,390,414,430,768,1024,1440]) {
    await page.setViewportSize({width,height:900});
    await expect(page.getByRole("button", {name:"Create group",exact:true})).toBeVisible();
    expect(await page.locator(".welcome-page").evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    expect((await page.locator(".welcome-star").first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await page.screenshot({path:test.info().outputPath("welcome-compact-desktop.png"),fullPage:true,animations:"disabled"});
  await page.getByLabel("Language",{exact:true}).selectOption("es");
  await expect(page.getByRole("link",{name:"Mi perfil",exact:true})).toBeVisible();
  await page.setViewportSize({width:320,height:740});
  await page.evaluate(()=>document.documentElement.setAttribute("data-theme","dark"));
  await page.screenshot({path:test.info().outputPath("welcome-compact-mobile-dark.png"),fullPage:true,animations:"disabled"});
  await page.emulateMedia({reducedMotion:"reduce"});
  expect(await page.locator(".welcome-star").first().evaluate(el=>getComputedStyle(el).transitionDuration)).toBe("0s");
  for(const target of ["#business-picker", "#welcome-news", "#welcome-help"]) {
    await page.locator(`.welcome-nav nav a[href="${target}"]`).click();
    await expect(page.locator(target)).toBeInViewport();
  }
  expect(errors).toEqual([]);
});
