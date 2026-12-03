import { test, expect } from "@playwright/test";
test("map locations are scoped, searchable and survive tile authentication failure", async ({ page }) => {
  const methods: string[] = [];
  await page.route("https://atlas.microsoft.com/**", (route) => route.abort());
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    let data: unknown;
    if(url.pathname === "/api/auth/login") data = { accessToken:"test-access",refreshToken:"test-refresh" };
    else if(url.pathname === "/api/auth/profile") data = {_id:"user1",userName:"test",name:"Test"};
    else if(url.pathname === "/api/users/me/preferences") data = {locale:"en",themeMode:"light",navigationDisplayMode:"iconsAndText"};
    else if(url.pathname === "/api/groups/user/test") data = [{_id:"business1",name:"One"},{_id:"business2",name:"Two"}];
    else if(url.pathname.endsWith("/permissions")) data = {groupId:url.pathname.split("/")[3], currentUserRole:"owner",permissions:{canViewAllData:true,canManageBilling:true}};
    else if(url.pathname.endsWith("/client-locations")) {
      methods.push(route.request().method());
      data = {locations:[{client:{_id:"c1",name:`${url.pathname.split("/")[3]} Garden`,serviceLocation:{latitude:38.84,longitude:0.1,label:"Saved address",isEnabled:true,radiusMeters:75}}}]};
    } else if(url.pathname === "/api/maps/token") return route.fulfill({status:503,json:{message:"Unavailable"}});
    else return route.fulfill({status:404,json:{message:"Unexpected endpoint"}});
    await route.fulfill({json:data});
  });
  await page.goto("./");
  await page.getByLabel("Email",{exact:true}).fill("test@example.com");
  await page.getByLabel("Password",{exact:true}).fill("password");
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await page.locator(".welcome-business-open").first().click();
  const navigation = page.getByRole("navigation", { name: "Menu", exact: true });
  if (!await navigation.getByRole("button", { name: "Map", exact: true }).isVisible()) {
    await navigation.getByRole("button", { name: "Management", exact: true }).click();
  }
  await navigation.getByRole("button", { name: "Map", exact: true }).click();
  await page.getByRole("button",{name:/business1 Garden/}).click();
  await expect(page.getByText("Coordinates: 38.84, 0.1")).toBeVisible();
  await expect(page.getByText("The map could not be displayed. You can still browse the location list.")).toBeVisible();
  await page.getByLabel("Search client locations…").fill("missing");
  await expect(page.getByText("No matching client locations.")).toBeVisible();
  await page.getByRole("button",{name:"Show all locations"}).click();
  await expect(page.getByRole("button",{name:/business1 Garden/})).toBeVisible();
  await page.getByLabel("Business",{exact:true}).selectOption("business2");
  await expect(page.getByRole("button",{name:/business2 Garden/})).toBeVisible();
  await expect(page.getByRole("button",{name:/business1 Garden/})).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading",{name:"Map",exact:true})).toBeVisible();
  expect(methods.every((method) => method === "GET")).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
