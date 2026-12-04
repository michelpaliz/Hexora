import { test, expect } from "@playwright/test";
import { expandBarActions } from "./workspace-switch";

test("main bar moves between viewport edges and retains the saved placement", async ({
  page,
  isMobile,
}) => {
  let preferences = {
    locale: "en",
    themeMode: "light",
    navigationDisplayMode: "iconsOnly",
    globalHeaderPosition: "bottom",
  };
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown;
    if (path === "/api/auth/profile")
      data = { _id: "u1", userName: "tester", name: "Test" };
    else if (path === "/api/users/me/preferences") {
      if (route.request().method() === "PATCH")
        preferences = { ...preferences, ...route.request().postDataJSON() };
      data = preferences;
    } else if (path === "/api/groups/user/tester")
      data = [{ _id: "g1", name: "Business", photoUrl: "https://images.example.test/business.svg" }];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: "member",
        permissions: { canViewAllData: false, canManageBilling: false },
      };
    else return route.fulfill({ status: 404, json: {} });
    await route.fulfill({ json: data });
  });
  await page.route("https://images.example.test/business.svg", route => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40"><rect width="120" height="40" fill="#2563eb"/></svg>' }));
  await page.goto("./settings");
  const bar = page.locator(".global-bottom-bar");
  const popup = page.getByRole("dialog", { name: "Quick preferences" });
  const checkGeometry = async (position: "top" | "bottom") => {
    await expect
      .poll(async () => {
        const b = await bar.boundingBox();
        return b
          ? Math.abs(
              position === "top"
                ? b.y
                : b.y + b.height - page.viewportSize()!.height,
            )
          : Infinity;
      })
      .toBeLessThan(2);
    const b = (await bar.boundingBox())!;
    const w = (await page.locator(".workspace").boundingBox())!;
    expect(b.height).toBeLessThan(160);
    expect(w.height).toBeGreaterThan(page.viewportSize()!.height - 160);
    expect(
      position === "top"
        ? w.y >= b.y + b.height - 1
        : w.y + w.height <= b.y + 1,
    ).toBe(true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  };
  await checkGeometry("bottom");
  const checkContextControls = async () => {
    if (!isMobile) {
      await expect(bar).toHaveCSS("height", "48px");
      await expect(page.locator(".tab-strip")).toHaveCSS("height", "36px");
      await expect(bar.locator(".bottom-avatar")).toHaveCSS("width", "32px");
    }
    await expect(bar.locator(".bottom-business-photo img")).toHaveCSS("object-fit", "cover");
    await expect(bar.locator(".bottom-business-photo img")).toHaveCSS("width", "30px");
    await expect(bar.locator(".bottom-business-photo img")).toHaveCSS("height", "30px");
    await expect(bar.locator(".bottom-business-photo")).toHaveCSS("height", "30px");
    await expect(bar.locator(".bottom-business-photo")).toHaveCSS("padding", "0px");
    await expect(bar.locator(".bottom-avatar")).toHaveCSS("border-radius", "50%");
    await expect(bar.locator(".bottom-brand")).toHaveCSS("height", isMobile ? "44px" : "36px");
    await expect(bar.locator(".bottom-business")).toHaveCSS("height", isMobile ? "48px" : "38px");
    await expect(bar.locator(".bottom-business-photo")).toHaveCSS("width", "30px");
    await expect(bar.locator(".bottom-business-photo")).toHaveCSS("border-radius", "8px");
    for (const selector of [".bottom-business .utility-context-chevron"]) {
      await expect(bar.locator(selector)).toHaveCSS("width", "14px");
      await expect(bar.locator(selector)).toHaveCSS("stroke-width", "1.75px");
    }
    const businessSelect = bar.getByRole("combobox", { name: "Business", exact: true });
    await businessSelect.focus();
    await expect(bar.locator(".bottom-business")).toHaveCSS("outline-style", "solid");
    if (!isMobile) {
      await businessSelect.click();
      await expect(bar.locator(".bottom-business .utility-context-chevron")).toHaveCSS("transform", "matrix(-1, 0, 0, -1, 0, 0)");
      await page.keyboard.press("Escape");
      // Native picker dismissal is owned by the browser/OS; moving focus also
      // closes it in headless Chromium on macOS.
      await bar.locator(".bottom-brand").focus();
      await expect(bar.locator(".bottom-business .utility-context-chevron")).toHaveCSS("transform", "none");
    }
  };
  await checkContextControls();
  await bar
    .getByRole("button", { name: "Move bar to top", exact: true })
    .click();
  await checkGeometry("top");
  await checkContextControls();
  await expect(page.getByRole("tabpanel", { name: "Settings" })).toBeVisible();
  await expect.poll(() => preferences.globalHeaderPosition).toBe("top");
  await page.reload();
  await checkGeometry("top");
  const moveDown = bar.getByRole("button", {
    name: "Move bar to bottom",
    exact: true,
  });
  await moveDown.focus();
  await page.keyboard.press("Enter");
  await checkGeometry("bottom");
  await expect.poll(() => preferences.globalHeaderPosition).toBe("bottom");
  await bar
    .getByRole("button", { name: "Quick preferences", exact: true })
    .click();
  await popup.getByRole("button", { name: "Top", exact: true }).click();
  await expect(page.locator(".app-shell")).toHaveAttribute(
    "data-bar-position",
    "top",
  );
  await checkGeometry("top");
  const p = (await popup.boundingBox())!;
  expect(p.y).toBeGreaterThanOrEqual((await bar.boundingBox())!.height);
  expect(p.y + p.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await page.keyboard.press("Escape");
  await expect(
    bar.getByRole("button", { name: "Quick preferences", exact: true }),
  ).toBeFocused();
  await page.reload();
  await expect(page.locator(".app-shell")).toHaveAttribute(
    "data-bar-position",
    "top",
  );
  await checkGeometry("top");
  await page.getByRole("button", { name: "Expand menu", exact: true }).click();
  if (isMobile) {
    const sidebar = (await page.locator(".sidebar").boundingBox())!;
    expect(sidebar.y).toBeGreaterThanOrEqual((await bar.boundingBox())!.height);
  }
  await bar
    .getByRole("button", { name: "Quick preferences", exact: true })
    .click();
  await popup.getByRole("button", { name: "Bottom", exact: true }).click();
  await checkGeometry("bottom");
  await page.keyboard.press("Escape");
  if (isMobile) {
    const sidebar = (await page.locator(".sidebar").boundingBox())!;
    expect(sidebar.y + sidebar.height).toBeLessThanOrEqual(
      (await bar.boundingBox())!.y,
    );
  }
  await bar
    .getByRole("button", { name: "Quick preferences", exact: true })
    .click();
  await expect(popup).toBeVisible();
  await popup.getByRole("switch", { name: "Show main bar" }).click();
  await expect(bar).toHaveClass(/bar-collapsed/);
  await popup.getByRole("button", { name: "Top", exact: true }).click();
  await checkGeometry("top");
  await popup.getByRole("switch", { name: "Show main bar" }).click();
  await expect(bar).not.toHaveClass(/bar-collapsed/);
  await checkGeometry("top");
});

for (const loadFailure of [false, true])
  test(`main bar applies locally despite ${loadFailure ? "load" : "save"} failure and retries an empty acknowledgement`, async ({
    page,
  }) => {
    let failSave = true;
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    let preferences = {
      locale: "en",
      themeMode: "light",
      navigationDisplayMode: "iconsOnly",
      globalHeaderPosition: "bottom",
    };
    await page.addInitScript(() => {
      sessionStorage.setItem(
        "hexora.react.session",
        JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
      );
      sessionStorage.setItem("hexora.react.business.u1", "g1");
    });
    await page.route("**/api/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/api/auth/profile")
        return route.fulfill({ json: { _id: "u1", userName: "tester" } });
      if (path === "/api/groups/user/tester")
        return route.fulfill({ json: [{ _id: "g1", name: "Business" }] });
      if (path.endsWith("/permissions"))
        return route.fulfill({
          json: {
            groupId: "g1",
            currentUserRole: "member",
            permissions: { canViewAllData: false, canManageBilling: false },
          },
        });
      if (path === "/api/users/me/preferences") {
        if (route.request().method() === "GET")
          return route.fulfill(
            loadFailure ? { status: 503, json: {} } : { json: preferences },
          );
        if (failSave) {
          await held;
          return route.fulfill({
            status: 503,
            json: { message: "Unavailable" },
          });
        }
        preferences = { ...preferences, ...route.request().postDataJSON() };
        return route.fulfill({ status: 200, body: "" });
      }
      return route.fulfill({ status: 404, json: {} });
    });
    await page.goto("./settings");
    const bar = page.locator(".global-bottom-bar");
    await expandBarActions(page);
    // The failed-load fixture uses the default Spanish locale.
    await bar
      .getByRole("button", {
        name: /Quick preferences|Preferencias rápidas/,
        exact: true,
      })
      .click();
    const popup = page.getByRole("dialog", {
      name: /Quick preferences|Preferencias rápidas/,
    });
    const top = popup.getByRole("button", { name: /^(Top|Superior)$/ });
    await expect(top).toBeEnabled();
    await top.click();
    await expect(page.locator(".app-shell")).toHaveAttribute(
      "data-bar-position",
      "top",
    );
    await expect.poll(async () => (await bar.boundingBox())!.y).toBeLessThan(2);
    // Movement must happen before the request is acknowledged.
    release();
    await expect(popup.getByRole("alert")).toContainText(
      /sync is still pending|Falta sincronizarla/,
    );
    await page.reload();
    await expect(page.locator(".app-shell")).toHaveAttribute(
      "data-bar-position",
      "top",
    );
    await expandBarActions(page);
    await bar
      .getByRole("button", {
        name: /Quick preferences|Preferencias rápidas/,
        exact: true,
      })
      .click();
    await expect(popup.getByRole("alert")).toContainText(
      /sync is still pending|Falta sincronizarla/,
    );
    failSave = false;
    await popup.getByRole("button", { name: /^(Retry|Reintentar)$/ }).click();
    await expect(popup.getByRole("alert")).toHaveCount(0);
    expect(preferences.globalHeaderPosition).toBe("top");
    await expect
      .poll(() =>
        page.evaluate(() =>
          localStorage.getItem("hexora.react.preferences.pending-position.u1"),
        ),
      )
      .toBeNull();
    await popup.getByRole("button", { name: /^(Bottom|Inferior)$/ }).click();
    await expect(page.locator(".app-shell")).toHaveAttribute(
      "data-bar-position",
      "bottom",
    );
    await expect(popup.getByRole("alert")).toHaveCount(0);
  });
