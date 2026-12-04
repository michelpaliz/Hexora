import { test, expect, type Page } from "@playwright/test";

const longText =
  "This description is intentionally long so that the compact list view must clamp it to roughly two lines while the reading pane keeps the complete wording available to the reader. ".repeat(
    3,
  );

async function setup(page: Page, theme: "light" | "dark" = "light") {
  const writes: string[] = [];
  const newsQueries: URLSearchParams[] = [];
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url()),
      path = url.pathname;
    if (route.request().method() !== "GET") {
      writes.push(path);
      return route.fulfill({ json: { ok: true } });
    }
    let data: unknown;
    if (path === "/api/auth/profile")
      data = { _id: "u1", userName: "tester", name: "Helen" };
    else if (path === "/api/users/me/preferences")
      data = { locale: "es", themeMode: theme };
    else if (path === "/api/groups/user/tester")
      data = [{ _id: "g1", name: "Garden business" }];
    else if (path === "/api/announcements") {
      newsQueries.push(url.searchParams);
      const category = url.searchParams.get("category");
      const all = [
        {
          id: "a1",
          title: "Facturas recurrentes",
          description: longText,
          content: "Contenido completo\ncon saltos de línea.",
          category: "feature",
          publishedAt: "2026-11-20T10:00:00Z",
          isRead: false,
          videoUrl: "https://www.youtube.com/watch?v=fixture",
        },
        {
          id: "a2",
          title: "Mejor búsqueda",
          description: "Resultados más rápidos.",
          content: "",
          category: "improvement",
          publishedAt: "2026-11-18T10:00:00Z",
          isRead: true,
        },
        {
          id: "a3",
          title: "Mantenimiento programado",
          description: "Interrupción breve el domingo.",
          category: "maintenance",
          isRead: true,
        },
        {
          id: "a4",
          title: "Sin categoría",
          description: "Anuncio sin categoría.",
          isRead: true,
          imageUrl: "javascript:alert(1)",
        },
      ];
      const rows = category ? all.filter((a) => a.category === category) : all;
      data = { announcements: rows, pagination: { page: 1, pages: 1 } };
    } else return route.fulfill({ status: 404, json: {} });
    return route.fulfill({ json: data });
  });
  await page.goto("./");
  await expect(page.locator(".business-home")).toBeVisible();
  await page.locator("#home-tab-news").click();
  await expect(page.locator(".home-news-item").first()).toBeVisible();
  return { writes, newsQueries };
}

const noHorizontalScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

test("master-detail news browsing keeps selection, read state and focus", async ({
  page,
}, info) => {
  const { writes } = await setup(page);
  await expect(
    page.getByRole("heading", { name: "Novedades", exact: true }),
  ).toBeVisible();
  const items = page.locator(".home-news-item");
  await expect(items).toHaveCount(4);
  // Category labels come only from explicit backend values.
  await expect(items.nth(0)).toContainText("Nueva función");
  await expect(items.nth(0)).toContainText("Nuevo");
  await expect(items.nth(1)).toContainText("Mejora");
  await expect(items.nth(2)).toContainText("Aviso");
  await expect(items.nth(3).locator(".home-news-meta")).toHaveCount(0);
  await expect(page.getByText("Leer más")).toHaveCount(0);
  // The redundant external label is gone; the selector keeps an accessible name.
  await expect(page.locator(".home-news-toolbar label")).toHaveCount(0);

  // Description is clamped in the list (about two lines).
  const clamp = await items
    .nth(0)
    .locator(".home-news-description")
    .evaluate((el) => {
      const lh = parseFloat(getComputedStyle(el).lineHeight);
      return el.getBoundingClientRect().height / lh;
    });
  expect(clamp).toBeLessThanOrEqual(2.2);

  const layout = page.locator(".home-news-workspace");
  const article = page.locator("article.home-news-article");
  const split = (await layout.getAttribute("data-layout")) === "split";
  await expect(page.getByRole("dialog")).toHaveCount(0);

  if (split) {
    // Desktop: list ≈35–40%, reading pane ≈60–65% of the full workspace width.
    const geometry = await page.evaluate(() => {
      const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      return {
        panel: box('[role="tabpanel"]').width,
        layout: box(".home-news-workspace").width,
        list: box(".master-detail-list").width,
        detail: box(".master-detail-detail").width,
        articleBottom: box("article.home-news-article").bottom,
        listBottom: box(".home-news-master").bottom,
        viewport: innerHeight,
      };
    });
    expect(geometry.layout).toBeGreaterThan(geometry.panel * 0.9);
    const share = geometry.list / (geometry.list + geometry.detail);
    expect(share).toBeGreaterThan(0.34);
    expect(share).toBeLessThan(0.41);
    expect(geometry.articleBottom).toBeLessThanOrEqual(geometry.viewport);
    expect(geometry.listBottom).toBeLessThanOrEqual(geometry.viewport);

    // First visible item is shown without being marked as read.
    await expect(items.nth(0)).toHaveAttribute("aria-current", "true");
    await expect(article).toContainText("Facturas recurrentes");
    await expect(items.nth(0)).toContainText("Nuevo");
    expect(writes).toEqual([]);
    await page.screenshot({ path: info.outputPath("news-split.png") });

    // Explicit selection records read state and shows the complete content.
    await items.nth(0).click();
    await expect.poll(() => writes).toEqual(["/api/announcements/a1/read"]);
    await expect(items.nth(0)).not.toContainText("Nuevo");
    await expect(article).toContainText("con saltos de línea.");
    await expect(article).toContainText(longText.trim().slice(0, 80));
    await expect(article.getByRole("link", { name: "Ver vídeo" })).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );

    // Keyboard selection; already-read items do not write; unsafe media is never rendered.
    await items.nth(3).focus();
    await page.keyboard.press("Enter");
    await expect(items.nth(3)).toHaveAttribute("aria-current", "true");
    await expect(items.nth(0)).not.toHaveAttribute("aria-current", "true");
    await expect(article.getByRole("heading", { name: "Sin categoría" })).toBeVisible();
    await expect(article.locator("img")).toHaveCount(0);
    await expect(items.nth(3)).toBeFocused();
    expect(writes).toEqual(["/api/announcements/a1/read"]);

    // Selection survives switching internal Home tabs.
    await page.locator('.home-tabs [role="tab"]').first().click();
    await page.locator("#home-tab-news").click();
    await expect(page.locator(".home-news-item").nth(3)).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(article).toContainText("Anuncio sin categoría.");
  } else {
    // Narrow: the list is primary; details open as a dedicated view.
    await expect(article).toBeHidden();
    await items.nth(0).click();
    await expect(page.locator(".master-detail-list")).toBeHidden();
    await expect(article).toBeVisible();
    await expect(
      article.getByRole("heading", { name: "Facturas recurrentes" }),
    ).toBeFocused();
    await expect(article).toContainText("con saltos de línea.");
    await expect(article.getByRole("link", { name: "Ver vídeo" })).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );
    await expect.poll(() => writes).toEqual(["/api/announcements/a1/read"]);
    await page.screenshot({ path: info.outputPath("news-mobile-detail.png") });
    await article.getByRole("button", { name: "Volver a novedades" }).click();
    await expect(article).toBeHidden();
    await expect(items.nth(0)).toBeFocused();
    await expect(items.nth(0)).not.toContainText("Nuevo");

    // Already-read items do not write; unsafe media is never rendered.
    await items.nth(3).click();
    await expect(
      article.getByRole("heading", { name: "Sin categoría" }),
    ).toBeFocused();
    await expect(article.locator("img")).toHaveCount(0);
    expect(writes).toEqual(["/api/announcements/a1/read"]);
    expect(await noHorizontalScroll(page)).toBe(true);
    await page.keyboard.press("Escape");
    await expect(items.nth(3)).toBeFocused();
  }
  expect(await noHorizontalScroll(page)).toBe(true);
});

async function chooseCategory(page: Page, value: string) {
  const toolbar = page.locator(".home-news-toolbar");
  const trigger = toolbar.getByRole("button", { name: "Filtros", exact: true });
  if (await trigger.isVisible()) {
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Filtros" });
    await dialog.getByLabel("Categoría").selectOption(value);
    await dialog.getByRole("button", { name: "Cerrar" }).last().click();
  } else await toolbar.getByLabel("Categoría").selectOption(value);
}

test("category filter queries the server, updates selection and can be cleared", async ({
  page,
}) => {
  const { newsQueries } = await setup(page, "dark");
  const toolbar = page.locator(".home-news-toolbar");
  await chooseCategory(page, "improvement");
  await expect(page.locator(".home-news-item")).toHaveCount(1);
  if ((await page.locator(".home-news-workspace").getAttribute("data-layout")) === "split") {
    // The previous selection is not in the results: the first match is shown.
    await expect(page.locator(".home-news-item").first()).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(page.locator("article.home-news-article")).toContainText(
      "Mejor búsqueda",
    );
  }
  await page.screenshot({ path: test.info().outputPath("news-dark.png") });
  expect(newsQueries.at(-1)?.get("category")).toBe("improvement");
  expect(newsQueries.at(-1)?.get("page")).toBe("1");

  // Intentional empty state with a recovery action.
  await chooseCategory(page, "bug_fix");
  await expect(page.locator(".home-news-item")).toHaveCount(0);
  await expect(page.locator(".home-news-empty")).toContainText(
    "No hay novedades en esta categoría.",
  );
  await expect(page.locator("article.home-news-article")).toHaveCount(0);
  await page.getByRole("button", { name: "Ver todas las novedades" }).click();
  await expect(page.locator(".home-news-item")).toHaveCount(4);

  await chooseCategory(page, "improvement");
  await expect(page.locator(".home-news-item")).toHaveCount(1);
  await toolbar.getByRole("button", { name: "Limpiar filtros" }).click();
  await expect(page.locator(".home-news-item")).toHaveCount(4);
  for (const width of [320, 768, 1100])
    await page.setViewportSize({ width, height: 800 }).then(async () =>
      expect(await noHorizontalScroll(page)).toBe(true),
    );
});
