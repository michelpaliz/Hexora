import { autoConfirm, answerConfirmation } from './confirmation-test';
import { test, expect, type Page } from "@playwright/test";
async function setup(page: Page, role = "owner") {
  const writes: { path: string; body: unknown }[] = [];
  const group = {
    _id: "g1",
    name: "Garden business",
    ownerId: "u1",
    userRoles: { u1: role, u2: "member" },
  };
  let docs = [
    {
      _id: "d1",
      groupId: "g1",
      fileName: "policy.pdf",
      title: "Insurance policy",
      category: "insurance",
      status: "pending_review",
      tags: ["annual"],
      counterparties: ["Garden"],
      createdAt: "2026-12-01T10:00:00Z",
    },
  ];
  let memberRole = "member";
  let invited = false;
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "hexora.react.session",
      JSON.stringify({ accessToken: "fixture", refreshToken: "fixture" }),
    );
    sessionStorage.setItem("hexora.react.business.u1", "g1");
  });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname,
      method = route.request().method();
    if (method !== "GET" && !path.endsWith("/members/profiles")) {
      const multipart = route
        .request()
        .headers()
        ["content-type"]?.includes("multipart");
      const body = multipart ? {} : route.request().postDataJSON();
      writes.push({ path, body });
      if (path === "/api/invitations") {
        invited = true;
        return route.fulfill({
          json: { _id: "i2", groupId: "g1", status: "Pending", role: "member" },
        });
      }
      if (path.endsWith("/users/u2/role")) {
        memberRole = body.role;
        return route.fulfill({ json: { ok: true } });
      }
      if (path.endsWith("/private-documents") && method === "POST") {
        const d = {
          ...docs[0],
          _id: "d2",
          title: "New document",
          fileName: "new.pdf",
        };
        docs = [...docs, d];
        return route.fulfill({ json: { document: d } });
      }
      if (path.endsWith("/private-documents/d1") && method === "PATCH") {
        docs[0] = { ...docs[0], ...body };
        return route.fulfill({ json: { document: docs[0] } });
      }
      if (path.endsWith("/private-documents/d1") && method === "DELETE") {
        docs = docs.filter((d) => d._id !== "d1");
        return route.fulfill({ status: 204 });
      }
      return route.fulfill({ json: { ok: true } });
    }
    let data: unknown = {};
    if (path === "/api/auth/profile")
      data = { _id: "u1", userName: "michael", name: "Michael" };
    else if (path === "/api/users/me/preferences")
      data = {
        locale: "en",
        themeMode: "light",
        navigationDisplayMode: "iconsOnly",
      };
    else if (path.startsWith("/api/groups/user/")) data = [group];
    else if (path.endsWith("/permissions"))
      data = {
        groupId: "g1",
        currentUserRole: role,
        permissions: { canViewAllData: true, canManageBilling: true },
      };
    else if (path === "/api/groups/g1") data = group;
    else if (path.endsWith("/members/profiles"))
      data = [
        { _id: "u1", name: "Michael", userName: "michael" },
        { _id: "u2", name: "Ana", email: "ana@example.com" },
      ];
    else if (path.endsWith("/members"))
      data = { groupId: "g1", userIds: ["u1", "u2"], userRoles: { u1: role, u2: memberRole } };
    else if (path === "/api/invitations/group/g1")
      data = [
        {
          _id: "i1",
          groupId: "g1",
          email: "pending@example.com",
          role: "member",
          status: "Pending",
        },
        ...(invited
          ? [
              {
                _id: "i2",
                groupId: "g1",
                email: "new@example.com",
                role: "member",
                status: "Pending",
              },
            ]
          : []),
      ];
    else if (path.endsWith("/private-documents")) data = docs;
    else if (path.startsWith("/api/invoices/group/") || path === "/api/clients")
      data = [];
    else return route.fulfill({ status: 404, json: {} });
    return route.fulfill({ json: data });
  });
  await page.goto("./home");
  return { writes };
}
test("documents filter, edit and upload with existing scoped API", async ({
  page,
}) => {
  const f = await setup(page);
  await page.locator("#home-tab-documents").click();
  await expect(
    page.getByRole("button", { name: "Insurance policy", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Search documents").fill("missing");
  await expect(page.getByText("No documents match these filters. Clear the filters to see all documents.")).toBeVisible();
  await page.getByLabel("Search documents").fill("annual");
  await page
    .getByRole("button", { name: "Insurance policy", exact: true })
    .click();
  await page.getByLabel("Title", { exact: true }).fill("Updated policy");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Updated policy", exact: true }),
  ).toBeVisible();
  expect(f.writes[0].path).toBe("/api/groups/g1/private-documents/d1");
  await page
    .getByRole("button", { name: "Upload document", exact: true })
    .click();
  await page
    .getByLabel("File (maximum 20 MB)", { exact: true })
    .setInputFiles({
      name: "new.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4 fixture"),
    });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "New document", exact: true }),
  ).toBeVisible();
  expect(f.writes.at(-1)?.path).toBe("/api/groups/g1/private-documents");
});
test("member roles and invitations require explicit confirmation", async ({
  page,
}) => {
  const f = await setup(page);
  await page.locator("#home-tab-members").click();
  await expect(page.getByRole("button", { name: "More actions: Ana", exact: true })).toBeVisible();
  await autoConfirm(page);
  await page.getByRole("button", { name: "More actions: Ana", exact: true }).click();
  await page.getByRole("menuitem", { name: "Edit role", exact: true }).click();
  await page.getByRole("combobox", { name: "Role", exact: true }).selectOption("co-admin");
  expect(f.writes).toHaveLength(0);
  await page.getByRole("button", { name: "Save role", exact: true }).click();
  await expect(page.getByRole("row").filter({ hasText: "Ana" })).toContainText("Co-administrator");
  await page
    .getByRole("button", { name: "Invite member", exact: true })
    .click();
  await page.getByLabel("Email", { exact: true }).fill("new@example.com");
  await page
    .getByRole("button", { name: "Send invitation", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Send invitation", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Invitations", exact: true }).click();
  await expect(
    page.getByText("new@example.com", { exact: true }),
  ).toBeVisible();
  expect(f.writes.map((w) => w.path)).toEqual([
    "/api/groups/g1/users/u2/role",
    "/api/invitations",
  ]);
  expect(
    await page
      .locator(".workspace-content")
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBe(true);
});
test("ordinary members do not receive business administration tabs", async ({
  page,
}) => {
  await setup(page, "member");
  await expect(page.locator("#home-tab-business")).toBeVisible();
  await expect(page.locator("#home-tab-members")).toHaveCount(0);
  await expect(page.locator("#home-tab-documents")).toHaveCount(0);
});
test("document deletion cancellation, uncertain writes and settings entry", async ({
  page,
}) => {
  const f = await setup(page);
  await page.goto("./settings");
  await page.getByRole("tab", { name: "Documents", exact: true }).click();
  await page.getByRole("tab", { name: "Files", exact: true }).click();
  await page
    .getByRole("button", { name: "Insurance policy", exact: true })
    .click();
  const feedbackDecision1 = answerConfirmation(page, 'dismiss');
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await feedbackDecision1;
  expect(f.writes).toHaveLength(0);
  await page.route("**/api/groups/g1/private-documents/d1", (route) =>
    route.fulfill({ status: 500, json: { message: "Unknown outcome" } }),
  );
  await page.getByLabel("Title", { exact: true }).fill("Unconfirmed");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByRole("tabpanel").getByText(/The result could not be confirmed/),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Save", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Review result", exact: true }),
  ).toBeVisible();
});
test("document search survives Home section switches and fits narrow layouts", async ({
  page,
}) => {
  await setup(page);
  await page.locator("#home-tab-documents").click();
  await page.getByLabel("Search documents").fill("annual");
  await page.locator("#home-tab-business").click();
  await page.locator("#home-tab-documents").click();
  await expect(page.getByLabel("Search documents")).toHaveValue("annual");
  await expect(
    page.getByRole("button", { name: "Insurance policy", exact: true }),
  ).toBeVisible();
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() =>
        page
          .locator(".workspace-content")
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      )
      .toBe(true);
  }
  await page.screenshot({
    path: `/tmp/hexora-management-${test.info().project.name}.png`,
  });
});

test("global Members shortcut opens the native business section",async({page})=>{
 await setup(page);if ((page.viewportSize()?.width ?? 1200) <= 700) await page.getByRole("button", {name: "More actions", exact: true}).click();await page.locator(".global-bottom-bar").getByRole("button",{name:"Members",exact:true}).click();await expect(page.locator("#home-tab-members")).toHaveAttribute("aria-selected","true");await expect(page.getByRole("button", { name: "More actions: Ana", exact: true })).toBeVisible();
});
