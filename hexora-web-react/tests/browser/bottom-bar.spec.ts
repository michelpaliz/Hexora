import { test, expect } from "@playwright/test";
import { expandBarActions } from "./workspace-switch";

test("workspace bottom bar preserves business scope and provides responsive controls", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    let data: unknown;
    if (url.pathname === "/api/auth/login")
      data = { accessToken: "fixture", refreshToken: "fixture" };
    else if (url.pathname === "/api/auth/profile")
      data = {
        _id: "u1",
        userName: "tester",
        name: "Helen",
        location: "Gandia, Spain",
      };
    else if (url.pathname === "/api/users/me/preferences")
      data = {
        locale: "en",
        themeMode: "light",
        globalHeaderPosition: "bottom",
        navigationDisplayMode: "iconsAndText",
      };
    else if (url.pathname === "/api/groups/user/tester")
      data = [
        { _id: "b1", name: "Social Hexora" },
        { _id: "b2", name: "Other business" },
      ];
    else if (url.pathname.endsWith("/permissions"))
      data = {
        groupId: url.pathname.split("/")[3],
        currentUserRole: "owner",
        permissions: { canViewAllData: true, canManageBilling: true },
      };
    else if (url.pathname.startsWith("/api/weather/"))
      data = {
        location: "Gandia, Spain",
        forecast: [
          {
            date: "2026-12-02",
            minTemp: 12,
            maxTemp: 17,
            skyDescription: "Nublado",
          },
        ],
      };
    else
      return route.fulfill({
        status: 404,
        json: { message: "Not in fixture" },
      });
    await route.fulfill({ json: data });
  });
  await page.goto("./");
  await page.getByLabel("Email", { exact: true }).fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page
    .getByRole("button", { name: "Social Hexora", exact: true })
    .click();
  const bar = page.getByRole("contentinfo", { name: "Workspace bar" });
  await expect(bar).toBeVisible();
  await expect(
    bar.getByRole("combobox", { name: "Business", exact: true }),
  ).toHaveValue("b1");
  await expandBarActions(page);
  await bar
    .getByRole("button", { name: "Quick preferences", exact: true })
    .click();
  await bar.getByRole("button", { name: "Dark", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.keyboard.press("Escape");
  await expect(
    bar.getByRole("button", { name: "Quick preferences", exact: true }),
  ).toBeFocused();
  await bar.getByRole("button", { name: "Downloads", exact: true }).click();
  // Downloads is native now: the panel lists this business's generated files.
  await expect(bar.getByText("Recent downloads", { exact: true })).toBeVisible();
  await expect(bar.getByText(/This feature remains in current Hexora/)).toHaveCount(0);
  await bar
    .getByRole("combobox", { name: "Business", exact: true })
    .selectOption("b2");
  await expect(
    bar.getByRole("combobox", { name: "Business", exact: true }),
  ).toHaveValue("b2");
  await expect(bar.getByText("Recent downloads", { exact: true })).toHaveCount(0);
  const bounds = await bar.boundingBox();
  expect(bounds!.x).toBe(0);
  expect(
    Math.abs(bounds!.y + bounds!.height - page.viewportSize()!.height),
  ).toBeLessThan(2);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({path: `/tmp/hexora-bottom-bar-${test.info().project.name}.png`});
  await bar.getByRole("button", {name: "Notifications", exact: true}).click();
  await expect(page.getByRole("heading", {name: "Notifications", exact: true})).toBeVisible();
  // Phones return through the secondary row; desktop through the brand logo.
  if (await bar.locator(".bar-more-toggle").isVisible()) {
    if ((await bar.locator(".bar-more-toggle").getAttribute("aria-expanded")) !== "true") await bar.locator(".bar-more-toggle").click();
    await bar.getByRole("button", { name: "Back to businesses", exact: true }).click();
  } else await bar.getByRole("button", { name: "Businesses", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Your businesses", exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
