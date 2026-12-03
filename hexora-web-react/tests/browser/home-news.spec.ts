import { test, expect, type Page } from "@playwright/test";

const longText =
  "This description is intentionally long so that the compact list view must clamp it to roughly two lines while the detail dialog keeps the complete wording available to the reader. ".repeat(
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

test("compact news feed opens accessible details and keeps the list in place", async ({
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

  // Description is clamped in the list (about two lines).
  const clamp = await items
    .nth(0)
    .locator(".home-news-description")
    .evaluate((el) => {
      const lh = parseFloat(getComputedStyle(el).lineHeight);
      return el.getBoundingClientRect().height / lh;
    });
  expect(clamp).toBeLessThanOrEqual(2.2);
  await page.screenshot({ path: info.outputPath("news-feed.png") });

  // Keyboard opens the detail; full content is visible; Escape restores focus.
  await items.nth(0).focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Facturas recurrentes" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("con saltos de línea.");
  await expect(dialog).toContainText(longText.trim().slice(0, 80));
  await expect(dialog.getByRole("link", { name: "Ver vídeo" })).toHaveAttribute(
    "rel",
    "noopener noreferrer",
  );
  await page.screenshot({ path: info.outputPath("news-detail.png") });
  await expect.poll(() => writes).toEqual(["/api/announcements/a1/read"]);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(items.nth(0)).toBeFocused();
  await expect(items.nth(0)).not.toContainText("Nuevo");

  // Already-read items do not write; unsafe media is never rendered.
  await items.nth(3).click();
  const plain = page.getByRole("dialog", { name: "Sin categoría" });
  await expect(plain.locator("img")).toHaveCount(0);
  await plain.getByRole("button", { name: "Cerrar" }).click();
  expect(writes).toEqual(["/api/announcements/a1/read"]);

  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("category filter queries the server and can be cleared", async ({
  page,
}) => {
  const { newsQueries } = await setup(page, "dark");
  const toolbar = page.locator(".home-news-toolbar");
  const trigger = toolbar.getByRole("button", { name: "Filtros" });
  if (await trigger.isVisible()) {
    await trigger.click();
    await page
      .getByRole("dialog", { name: "Filtros" })
      .getByLabel("Categoría")
      .selectOption("improvement");
    await page
      .getByRole("dialog", { name: "Filtros" })
      .getByRole("button", { name: "Cerrar" })
      .last()
      .click();
  } else await toolbar.getByLabel("Categoría").selectOption("improvement");
  await expect(page.locator(".home-news-item")).toHaveCount(1);
  await page.screenshot({ path: test.info().outputPath("news-dark.png") });
  expect(newsQueries.at(-1)?.get("category")).toBe("improvement");
  expect(newsQueries.at(-1)?.get("page")).toBe("1");
  await toolbar.getByRole("button", { name: "Limpiar filtros" }).click();
  await expect(page.locator(".home-news-item")).toHaveCount(4);
  for (const width of [320, 768])
    await page.setViewportSize({ width, height: 800 }).then(async () =>
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true),
    );
});
