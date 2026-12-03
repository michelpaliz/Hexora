import { test, expect, type Page } from "@playwright/test";

test("guided assistant renders scoped paginated results and inclusive date filters", async ({ page }) => {
  await fixture(page);
  await page.route("**/api/groups/user/test", route => route.fulfill({ json: [{ _id: "business1", name: "Business One", features: { premiumAiChat: true } }] }));
  const table = { columns: [{key:"description",label:"Concept"},{key:"amountFormatted",label:"Amount",align:"right"}], rows: [{description:"Transfer",amountFormatted:"600,00 €"}], summary:{label:"Total period",amountFormatted:"98.260,24 €"},totalAvailable:133 };
  await page.route("**/api/insights/chat/auto", route => {
    expect(route.request().postDataJSON().interactionMode).toBe("guided");
    return route.fulfill({json:{message:"Bank income",table,tableQuery:{endpoint:"/api/insights/chat/table/bank-movements",method:"POST",kind:"income"},menu:{title:"Options",options:[{label:"Breakdown",action:"__menu__:income:breakdown"}]}}});
  });
  await page.route("**/api/insights/chat/table/bank-movements", route => {
    const body=route.request().postDataJSON(); expect(body.groupId).toBe("business1");
    if(body.filterDateFrom) expect(body.filterDateTo).toBe("2026-12-01");
    return route.fulfill({json:{table:{...table,rows:[{description:`Page ${body.page} transfer`,amountFormatted:"600,00 €"}]},pagination:{page:body.page,totalPages:14,totalRows:133}}});
  });
  await page.goto("./aiChat");
  await page.getByLabel("Change mode",{exact:true}).selectOption("guided");
  await page.getByRole("button",{name:"Explore options",exact:true}).click();
  await expect(page.getByText("Page 1 transfer",{exact:true})).toBeVisible();
  await expect(page.getByText("98.260,24 €",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Next page",exact:true}).click();
  await expect(page.getByText("Page 2 transfer",{exact:true})).toBeVisible();
  await page.getByLabel("From",{exact:true}).fill("2026-11-01"); await page.getByLabel("To",{exact:true}).fill("2026-11-30");
  await page.getByRole("button",{name:"Filter dates",exact:true}).click();
  await expect(page.getByText("Page 1 transfer",{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("AI questions preserve drafts on failure and use scoped follow-up context", async ({ page }) => {
  await fixture(page);
  await page.route("**/api/groups/user/test", route => route.fulfill({ json: [{ _id: "business1", name: "Business One", features: { premiumAiChat: true } }] }));
  let calls = 0;
  await page.route("**/api/insights/chat/auto", async route => {
    const body = route.request().postDataJSON();
    expect(body.groupId).toBe("business1");
    expect(body.interactionMode).toBe("openQuestions");
    calls++;
    if (calls === 1) return route.fulfill({ status: 500, json: { message: "Failed" } });
    if (calls === 3) expect(body.history).toHaveLength(2);
    return route.fulfill({ json: { message: "Business answer" } });
  });
  await page.goto("./aiChat");
  await page.getByLabel("Type your question…").fill("Business question");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByLabel("Type your question…")).toHaveValue("Business question");
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.getByText("Business answer", { exact: true })).toBeVisible();
  await page.getByLabel("Type your question…").fill("Follow up");
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page.getByRole("tab", { name: /^AI Assistant/ }).click();
  await expect(page.getByLabel("Type your question…")).toHaveValue("Follow up");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByLabel("Type your question…")).toHaveValue("");
  expect(calls).toBe(3);
});

test("AI direct navigation denies members before calling Insights", async ({ page }) => {
  await fixture(page, true);
  let calls = 0;
  page.on("request", request => { if (request.url().includes("/api/insights/")) calls++; });
  await page.goto("./aiChat");
  await expect(page.getByText("The assistant requires owner, admin or co-admin access and the AI Chat feature.")).toBeVisible();
  expect(calls).toBe(0);
});

test("business chat allows members, loads history and hides deleted content", async ({ page }) => {
  await fixture(page, true);
  await page.route("**/api/groups/*/chat/**", async route => {
    expect(route.request().method()).toBe("GET");
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/conversations")) return route.fulfill({ json: { conversations: [{ id: "c1", title: "General", type: "general" }] } });
    return route.fulfill({ json: { messages: [{ id: url.search ? "m0" : "m1", conversationId: "c1", senderId: "u2", senderName: "Ana", body: url.search ? "Older message" : "Hidden deleted text", isDeleted: !url.search, createdAt: "2026-12-02T12:00:00Z" }], hasMore: !url.search, nextCursor: url.search ? null : "m1" } });
  });
  await page.goto("./businessChat");
  // Scope to the chat list: the navigation tree also has a "General" category.
  const channel = page.getByRole("navigation", { name: "Conversations" }).getByRole("button", { name: "General", exact: true });
  await channel.click();
  await expect(page.getByText("Message deleted", { exact: true })).toBeVisible();
  await expect(page.getByText("Hidden deleted text", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Load older messages" }).click();
  await expect(page.getByText("Older message", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page.getByRole("tab", { name: "Business Chat", exact: true }).click();
  // The selection survives the tab switch: the conversation stays open, and on
  // wide layouts the list (a separate view on narrow ones) marks it as active.
  await expect(page.getByRole("heading", { name: "General", level: 2 })).toBeVisible();
  if (await channel.isVisible()) await expect(channel).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("services paginate, retain filters in tabs and isolate business details", async ({
  page,
}) => {
  await fixture(page);
  await page
    .getByRole("button", { name: "Services", exact: true })
    .last()
    .click();
  await page
    .getByRole("button", { name: "business1 service 00", exact: true })
    .click();
  await expect(
    page.getByText("Weather sensitive", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "business1 service 50", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Search by name prefix…").fill("business1 service 59");
  await expect(
    page.getByRole("button", { name: "business1 service 59", exact: true }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page.getByRole("tab", { name: "Services", exact: true }).click();
  await expect(page.getByLabel("Search by name prefix…")).toHaveValue(
    "business1 service 59",
  );
  await page.getByLabel("Status", { exact: true }).selectOption("true");
  await expect(
    page.getByText("No services match these filters."),
  ).toBeVisible();
  await page.getByLabel("Business", { exact: true }).selectOption("business2");
  await expect(
    page.getByRole("button", { name: "business2 service 00", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Services", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("services direct link is permission gated without requesting data", async ({
  page,
}) => {
  await fixture(page, true);
  const requests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/services")
      requests.push(request.url());
  });
  await page.goto("./services");
  await expect(
    page.getByText(
      "You do not have permission to view data for this business.",
    ),
  ).toBeVisible();
  expect(requests).toEqual([]);
});

test("providers search, paginate and retain their read-only details", async ({
  page,
}) => {
  await fixture(page);
  await page
    .getByRole("button", { name: "Providers", exact: true })
    .last()
    .click();
  await page
    .getByRole("button", { name: "business1 provider 00", exact: true })
    .click();
  await expect(
    page.getByText("Calle 0, Madrid", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "business1 provider 50", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Search providers…").fill("provider 59");
  await expect(
    page.getByRole("button", { name: "business1 provider 59", exact: true }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page.getByRole("tab", { name: "Providers", exact: true }).click();
  await expect(page.getByLabel("Search providers…")).toHaveValue("provider 59");
});

test("clients paginate, filter, show details and isolate business data", async ({
  page,
}) => {
  await fixture(page);
  await page
    .getByRole("button", { name: "Clients", exact: true })
    .last()
    .click();
  await page
    .getByRole("button", { name: "business1 client 00", exact: true })
    .click();
  await expect(page.getByText("Legal 0", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "business1 client 50", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Search by name…", { exact: true }).fill("client 59");
  await expect(
    page.getByRole("button", { name: "business1 client 59", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Status", { exact: true }).selectOption("true");
  await expect(page.getByText("No clients match these filters.")).toBeVisible();
  await page.getByLabel("Business", { exact: true }).selectOption("business2");
  await expect(
    page.getByRole("button", { name: "business2 client 00", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Legal 0", { exact: true })).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Clients", exact: true }),
  ).toBeVisible();
});

async function fixture(page: Page, denied = false) {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    let data: unknown;
    if (url.pathname === "/api/auth/login")
      data = { accessToken: "test-access", refreshToken: "test-refresh" };
    else if (url.pathname === "/api/auth/profile")
      data = { _id: "user1", userName: "test", name: "Test User" };
    else if (url.pathname === "/api/users/me/preferences")
      data = {
        navigationDisplayMode: "automatic",
        themeMode: "light",
        locale: "en",
      };
    else if (url.pathname === "/api/groups/user/test")
      data = [
        { _id: "business1", name: "Business One" },
        { _id: "business2", name: "Business Two" },
      ];
    else if (url.pathname.endsWith("/permissions"))
      data = {
        groupId: url.pathname.split("/")[3],
        currentUserRole: denied ? "member" : "owner",
        permissions: { canViewAllData: !denied, canManageBilling: !denied },
      };
    else if (url.pathname === "/api/agenda/work") {
      const groupId = url.searchParams.get("groupId");
      const from = new Date(url.searchParams.get("from")!);
      const skip = Number(url.searchParams.get("skip"));
      const items = Array.from({ length: 55 }, (_, i) => ({
        _id: "recurring-base",
        id: `${groupId}-occurrence-${i}`,
        groupId,
        title: `${groupId} event ${i}`,
        description: "Event description",
        startDate: new Date(from.getTime() + i * 3600000).toISOString(),
        endDate: new Date(from.getTime() + (i + 1) * 3600000).toISOString(),
      }));
      data = {
        items: items.slice(skip, skip + 50),
        total: items.length,
        hasMore: skip + 50 < items.length,
      };
    } else if (url.pathname === "/api/services") {
      const groupId = url.searchParams.get("groupId");
      const q = url.searchParams.get("q") || "";
      const active = url.searchParams.get("active");
      const skip = Number(url.searchParams.get("skip"));
      const items = Array.from({ length: 60 }, (_, index) => ({
        _id: `${groupId}-service-${index}`,
        groupId,
        name: `${groupId} service ${String(index).padStart(2, "0")}`,
        isActive: index % 2 === 0,
        defaultMinutes: index === 0 ? null : 90,
        workEnvironment: "outdoor",
        weatherSensitive: true,
      })).filter(
        (service) =>
          service.name.startsWith(q) &&
          (active === null || String(service.isActive) === active),
      );
      data = {
        items: items.slice(skip, skip + 50),
        total: items.length,
        limit: 50,
        skip,
        hasMore: skip + 50 < items.length,
      };
    } else if (url.pathname === "/api/clients") {
      const groupId = url.searchParams.get("groupId");
      const search = url.searchParams.get("q") || "";
      const active = url.searchParams.get("active");
      const skip = Number(url.searchParams.get("skip"));
      data = Array.from({ length: 60 }, (_, index) => ({
        _id: `${groupId}-client-${index}`,
        groupId,
        name: `${groupId} client ${String(index).padStart(2, "0")}`,
        isActive: index % 2 === 0,
        contact: { email: null, phone: null },
        billing: { legalName: `Legal ${index}`, taxId: null },
      }))
        .filter(
          (client) =>
            client.name.includes(search) &&
            (active === null || String(client.isActive) === active),
        )
        .slice(skip, skip + 51);
    } else if (url.pathname === "/api/providers") {
      const groupId = url.searchParams.get("groupId");
      data = Array.from({ length: 60 }, (_, index) => ({
        _id: `${groupId}-provider-${index}`,
        groupId,
        name: `${groupId} provider ${String(index).padStart(2, "0")}`,
        email: null,
        phone: null,
        taxId: null,
        address: { street: `Calle ${index}`, city: "Madrid" },
      }));
    } else if (url.pathname.startsWith("/api/invoices/group/")) {
      const groupId = url.pathname.split("/").pop();
      data = Array.from({ length: 60 }, (_, index) => ({
        _id: `${groupId}-${index}`,
        groupId,
        invoiceNumber: index === 0 ? null : `${index + 1}-26`,
        clientName:
          groupId === "business1"
            ? `First client ${index}`
            : `Second client ${index}`,
        status: index % 2 ? "issued" : "draft",
        paymentStatus: "unpaid",
        currency: "EUR",
        issueDate: "2026-11-28T12:00:00Z",
        totals: { total: 121, subtotal: 100, taxTotal: 21 },
      }));
    } else if (/^\/api\/invoices\/business[12]-\d+$/.test(url.pathname)) {
      const id = url.pathname.split("/").at(-1)!; const [groupId, value] = id.split("-"); const index = Number(value);
      data = { _id: id, groupId, invoiceNumber: index === 0 ? null : `${index + 1}-26`, clientName: `${groupId === "business1" ? "First" : "Second"} client ${index}`, status: index % 2 ? "issued" : "draft", currency: "EUR", totals: { total: 121, subtotal: 100, taxTotal: 21 } };
    } else {
      await route.fulfill({
        status: 404,
        json: { message: "Unexpected endpoint" },
      });
      return;
    }
    await route.fulfill({ json: data });
  });
  await page.goto("./");
  await page.getByLabel("Email", { exact: true }).fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.locator(".welcome-business-open").first().click();
  await expect(
    page.locator(".business-home"),
  ).toBeVisible();
}
test("API contract fixture: list, filter, selection, pagination and responsive canvas", async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await fixture(page);
  await page
    .getByRole("button", { name: "Invoices", exact: true })
    .last()
    .click();
  await expect(page.getByRole("table")).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(50);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(10);
  await page.getByRole("button", { name: "Issued", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(30);
  await page
    .getByPlaceholder("Search number or client…")
    .fill("First client 59");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: "60-26", exact: true }).click();
  await expect(
    page.getByRole("complementary", { name: "View details" }),
  ).toBeVisible();
  await expect(page.locator('tbody tr[data-selected="true"]')).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
  await page.screenshot({
    path: testInfo.outputPath("invoice-list.png"),
    fullPage: true,
  });
});
test("business change clears filters and never shows previous business records", async ({
  page,
}) => {
  await fixture(page);
  await page
    .getByRole("button", { name: "Invoices", exact: true })
    .last()
    .click();
  await expect(
    page.getByText("First client 59", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Business", { exact: true }).selectOption("business2");
  await expect(
    page.getByText("Second client 59", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("First client 59", { exact: true })).toHaveCount(
    0,
  );
  await page.reload();
  await expect(page.getByLabel("Business", { exact: true })).toHaveValue(
    "business2",
  );
  await expect(
    page.getByText("Second client 59", { exact: true }),
  ).toBeVisible();
});
test("permission denial blocks direct invoice navigation and its request", async ({
  page,
}) => {
  let invoiceRequests = 0;
  page.on("request", (request) => {
    if (request.url().includes("/invoices/group/")) invoiceRequests++;
  });
  await fixture(page, true);
  await page.goto("invoices");
  await expect(
    page.getByText(
      "You do not have permission to view data for this business.",
    ),
  ).toBeVisible();
  expect(invoiceRequests).toBe(0);
});
test("workspace tabs restore and compact sidebar releases desktop width", async ({
  page,
}, testInfo) => {
  await fixture(page);
  await page
    .getByRole("button", { name: "Invoices", exact: true })
    .last()
    .click();
  await expect(page.getByRole("table")).toBeVisible();
  if (testInfo.project.name === "desktop") {
    const before = await page.locator(".workspace").boundingBox();
    await page
      .getByRole("button", { name: "Collapse menu", exact: true })
      .click();
    await expect(page.locator(".sidebar")).toHaveCSS("width", "52px");
    const after = await page.locator(".workspace").boundingBox();
    expect(after!.width).toBeGreaterThan(before!.width + 180);
  }
  await page.reload();
  await expect(page.getByRole("table")).toBeVisible();
  await page
    .getByRole("button", { name: "Close Invoices", exact: true })
    .click();
  await expect(
    page.locator(".business-home"),
  ).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
});

test("PDF action uses authenticated endpoint and downloads only on request", async ({
  page,
}) => {
  await fixture(page);
  let downloads = 0;
  await page.route("**/api/invoices/*/pdf", async (route) => {
    expect(route.request().headers().authorization).toBe("Bearer test-access");
    downloads++;
    await route.fulfill({
      contentType: "application/pdf",
      body: "%PDF-1.4\n%%EOF",
    });
  });
  await page.goto("./invoices");
  await page.getByRole("button", { name: "60-26", exact: true }).click();
  expect(downloads).toBe(0);
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  const completed = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download PDF", exact: true }).click();
  expect((await completed).suggestedFilename()).toBe("60-26.pdf");
  expect(downloads).toBe(1);
});

test("late business response cannot replace the newly selected business", async ({
  page,
}) => {
  await fixture(page);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let started = false;
  await page.route("**/api/invoices/group/business1", async (route) => {
    started = true;
    await gate;
    await route
      .fulfill({
        json: [
          {
            _id: "old",
            groupId: "business1",
            status: "issued",
            invoiceNumber: "OLD",
            clientName: "Stale business record",
          },
        ],
      })
      .catch(() => {});
  });
  await page
    .getByRole("button", { name: "Invoices", exact: true })
    .last()
    .click();
  await expect.poll(() => started).toBe(true);
  await page.getByLabel("Business", { exact: true }).selectOption("business2");
  await expect(
    page.getByText("Second client 59", { exact: true }),
  ).toBeVisible();
  release();
  await expect(page.getByText("Stale business record")).toHaveCount(0);
});

test("Spanish, dark surfaces and keyboard tab navigation", async ({
  page,
}, testInfo) => {
  await fixture(page);
  await page
    .getByRole("button", { name: "Invoices", exact: true })
    .last()
    .click();
  await expect(page.getByRole("table")).toBeVisible();
  await page.getByLabel("Language", { exact: true }).selectOption("es");
  await page.getByLabel("Tema", { exact: true }).selectOption("dark");
  await expect(page.getByRole("heading", { name: "Facturas" })).toBeVisible();
  await page.getByRole("button", { name: "60-26", exact: true }).click();
  await expect(page.locator('tbody tr[data-selected="true"]')).toHaveCSS(
    "background-color",
    "rgb(25, 43, 64)",
  );
  await page.getByRole("tab", { name: "Facturas" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(
    page.getByRole("heading", { name: "Tu espacio de trabajo" }),
  ).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("table")).toBeVisible();
  if (testInfo.project.name === "mobile") {
    await page
      .getByRole("button", { name: "Expandir menú", exact: true })
      .click();
    await expect(
      page.locator(".sidebar").getByText("Compactar menú", { exact: true }),
    ).toBeVisible();
    await page
      .locator(".sidebar")
      .getByRole("button", { name: "Compactar menú", exact: true })
      .click();
    await expect(page.locator(".sidebar")).toHaveCSS("width", "52px");
  }
});

test("calendar retains month and page, shows occurrences and isolates businesses", async ({
  page,
}) => {
  await fixture(page);
  await page.goto("./calendar");
  await expect(page.getByRole("heading", {name:"Calendar", exact:true})).toBeVisible();
  if(await page.locator(".mobile-menu-scrim").isVisible()) await page.locator(".sidebar .collapse-action").click();
  await page.getByRole("button", { name: "Agenda", exact: true }).click();
  await page.getByLabel("Selected date", { exact: true }).fill("2026-03-01");
  await page
    .getByRole("button", { name: /business1 event 0$/ })
    .click();
  await expect(
    page.getByText("Event description", { exact: true }),
  ).toBeVisible();
  await page
    .locator(".pagination")
    .getByRole("button", { name: "Next", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: /business1 event 50$/ }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page.getByRole("tab", { name: "Calendar", exact: true }).click();
  await expect(page.getByLabel("Selected date", { exact: true })).toHaveValue(
    "2026-03-01",
  );
  await expect(
    page.getByRole("button", { name: /business1 event 50$/ }),
  ).toBeVisible();
  await page.getByLabel("Business", { exact: true }).selectOption("business2");
  await expect(page.getByLabel("Business",{exact:true})).toHaveValue("business2");
  await page.goto("./calendar");
  await expect(page.getByRole("heading", {name:"Calendar", exact:true})).toBeVisible();
  if(await page.locator(".mobile-menu-scrim").isVisible()) await page.locator(".sidebar .collapse-action").click();
  await expect(
    page.getByRole("button", { name: /business2 event 0$/ }),
  ).toBeVisible();
  await expect(
    page.getByText("Event description", { exact: true }),
  ).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Calendar", exact: true }),
  ).toBeVisible();

  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("calendar denies direct links without fetching business events", async ({
  page,
}) => {
  await fixture(page, true);
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/agenda/work")) requests.push(request.url());
  });
  await page.goto("./calendar");
  await expect(
    page.getByText(
      "You do not have permission to view data for this business.",
    ),
  ).toBeVisible();
  expect(requests).toEqual([]);
});

test("calendar errors are recoverable and empty months are explicit", async ({
  page,
}) => {
  await fixture(page);
  let fail = true;
  await page.route("**/api/agenda/work?**", (route) =>
    route.fulfill({
      status: fail ? 403 : 200,
      contentType: "application/json",
      body: JSON.stringify(fail ? {} : { items: [], total: 0, hasMore: false }),
    }),
  );
  await page.goto("./calendar");
  await expect(page.getByRole("heading", {name:"Calendar", exact:true})).toBeVisible();
  if(await page.locator(".mobile-menu-scrim").isVisible()) await page.locator(".sidebar .collapse-action").click();
  await expect(
    page.getByText(
      "You do not have permission to view data for this business.",
    ),
  ).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await page.getByRole("button",{name:"Month",exact:true}).click();
  await expect(page.locator(".calendar-cell")).toHaveCount(42);
  await expect(page.locator(".calendar-event")).toHaveCount(0);
});
