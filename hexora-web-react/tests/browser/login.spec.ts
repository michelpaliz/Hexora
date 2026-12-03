import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/**", async (route) => {
    if (route.request().url().includes("/announcements/public"))
      return route.fulfill({
        json: {
          announcements: [
            {
              title: "Product update",
              description: "Latest improvements",
              publishedAt: "2026-11-27T12:00:00Z",
            },
          ],
        },
      });
    if (route.request().url().includes("/auth/login"))
      return route.fulfill({
        status: 401,
        json: { message: "Invalid credentials" },
      });
    return route.fulfill({ status: 401, json: { message: "Not signed in" } });
  });
  await page.goto("./");
  await page.getByRole("button", { name: "English", exact: true }).click();
});

test("login layout, validation, password visibility and recoverable error", async ({
  page,
}) => {
  await expect(
    page.getByRole("heading", { name: "Welcome back!" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Product update" }),
  ).toBeVisible();
  const submit = page.getByRole("button", { name: "Sign in", exact: true });
  await expect(submit).toBeDisabled();
  await page.getByLabel("Email", { exact: true }).fill("member@example.com");
  const password = page.getByLabel("Password", { exact: true });
  await password.fill("test-password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(password).toHaveAttribute("type", "password");
  await submit.click();
  await expect(page.getByRole("alert")).toContainText("Invalid credentials");
  await expect(password).toHaveValue("test-password");
  await expect(submit).toBeEnabled();
  await expect(
    page.getByRole("link", { name: "Register", exact: true }),
  ).toHaveAttribute("href", /#\/register$/);
  await expect(
    page.getByRole("link", { name: "Recover your password here." }),
  ).toHaveAttribute("href", /#\/forgot-password$/);
  await expect(
    page.getByRole("link", { name: "Download the mobile app" }),
  ).toHaveAttribute("href", /#\/download-app$/);
});

test("Spanish, narrow layout, dark mode and news error", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.route("**/api/announcements/public**", (route) =>
    route.fulfill({ status: 503, json: {} }),
  );
  await page.getByRole("button", { name: "Español", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "¡Bienvenido de nuevo!" }),
  ).toBeVisible();
  await expect(
    page.getByText("No se han podido cargar las novedades."),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await expect(
    page.getByLabel("Correo electrónico", { exact: true }),
  ).toBeVisible();
});
