import { autoConfirm } from './confirmation-test';
import { test, expect } from "@playwright/test";
for (const negative of [false, true])
  test(`bank ${negative ? "expense" : "income"} actions save notes, link documents, retain failures, mark locally and share only with eligible chats`, async ({
    page,
  }) => {
    let notes = "Reviewed",
      fail = true;
    let ids: string[] = [];
    const writes: { path: string; body: any }[] = [];
    await autoConfirm(page);
    await page.route("**/api/**", async (route) => {
      const req = route.request(),
        url = new URL(req.url()),
        path = url.pathname;
      let data: unknown;
      if (req.method() !== "GET" && path !== "/api/auth/login") {
        const body = req.postDataJSON();
        writes.push({ path, body });
        if (path.endsWith("/ai-match-suggestions")) {
          expect(body).toMatchObject({
            groupId: "b1",
            direction: "auto",
            includeLinked: true,
            maxCombinationSize: 3,
          });
          const direction = negative ? "expense" : "income";
          const documentKind = negative ? "expense" : "invoice";
          const document = {
            id: "inv1",
            documentKind,
            documentNumber: "417-26",
            issueDate: "2026-11-02",
            total: 123.45,
            currency: "EUR",
            counterpartyName: "Client One",
            alreadyLinked: true,
          };
          data = {
            entryId: "e1",
            direction,
            aiUsed: false,
            suggestions: [
              {
                suggestionId: "best",
                rank: 1,
                direction,
                totalAmount: 123.45,
                amountDelta: 0,
                score: 0.9,
                counterpartyName: "Client One",
                documents: [document],
                reasonLabels: ["Amount matches"],
                apply: { supported: true },
              },
              {
                suggestionId: "combo",
                rank: 2,
                direction,
                totalAmount: 125,
                amountDelta: 1.55,
                score: 0.7,
                counterpartyName: "Client One",
                documents: [
                  { ...document, total: 100 },
                  {
                    ...document,
                    id: "inv2",
                    documentNumber: "418-26",
                    total: 25,
                  },
                ],
                apply: { supported: true },
              },
            ],
          };
        } else if (path.endsWith("/notes")) {
          if (fail) {
            fail = false;
            return route.fulfill({ status: 403, json: {} });
          }
          notes = body.notes;
          data = { ok: true, entryId: "e1", notes };
        } else if (path.endsWith("/invoice") || path === "/api/expenses/link") {
          ids = negative ? body.expenseIds : body.invoiceIds;
          data = { ok: true, entryId: "e1" };
        } else if (path.endsWith("/bank-transaction"))
          data = {
            id: "m",
            conversationId: "c1",
            senderId: "u1",
            senderName: "Test",
            body: body.body,
            createdAt: "2026-12-02T00:00:00Z",
            isDeleted: false,
          };
        else return route.fulfill({ status: 404, json: {} });
      } else if (path === "/api/auth/login")
        data = { accessToken: "fixture", refreshToken: "fixture" };
      else if (path === "/api/auth/profile")
        data = { _id: "u1", userName: "tester", name: "Test" };
      else if (path === "/api/users/me/preferences")
        data = {
          locale: "en",
          themeMode: "light",
          navigationDisplayMode: "iconsAndText",
        };
      else if (path === "/api/groups/user/tester")
        data = [
          {
            _id: "b1",
            name: "Bank business",
            features: { premiumBanking: true },
          },
        ];
      else if (path.endsWith("/permissions"))
        data = {
          groupId: "b1",
          currentUserRole: "owner",
          permissions: { canViewAllData: true, canManageBilling: true },
        };
      else if (path === "/api/statements/entries")
        data = {
          items: [
            {
              _id: "e1",
              groupId: "b1",
              description: "Garden payment",
              notes,
              amount: negative ? -123.45 : 123.45,
              invoiceIds: negative ? [] : ids,
              expenseDocumentIds: negative ? ids : [],
            },
          ],
          page: 1,
          size: 50,
          total: 1,
          totalPages: 1,
        };
      else if (path === "/api/expenses")
        data = {
          expenses: [
            {
              id: "inv1",
              groupId: "b1",
              invoiceNumber: "417-26",
              vendorName: "Garden",
              total: 123.45,
              currency: "EUR",
            },
          ],
          page: 1,
          size: 50,
          total: 1,
          totalPages: 1,
        };
      else if (path === "/api/expenses/inv1")
        data = {
          id: "inv1",
          groupId: "b1",
          invoiceNumber: "417-26",
          vendorName: "Garden",
          total: 123.45,
          currency: "EUR",
        };
      else if (path === "/api/invoices/inv1")
        data = {
          _id: "inv1",
          groupId: "b1",
          invoiceNumber: "417-26",
          clientName: "Garden",
          status: "issued",
          currency: "EUR",
          total: 123.45,
          issueDate: "2026-12-01",
          totals: { total: 123.45, subtotal: 123.45, taxTotal: 0 },
          lines: [],
        };
      else if (path === "/api/invoices/search/manual-link")
        data = {
          ok: true,
          query: { groupId: "b1" },
          invoices: [
            {
              id: "inv1",
              invoiceNumber: "417-26",
              clientName: "Garden",
              total: 123.45,
              currency: "EUR",
              isLinked: false,
            },
          ],
        };
      else if (path.endsWith("/chat/conversations"))
        data = {
          capabilities: { canShareBankTransactions: true },
          conversations: [
            {
              id: "c1",
              title: "Finance team",
              type: "team",
              canShareBankTransaction: true,
            },
            {
              id: "c2",
              title: "General team",
              type: "team",
              canShareBankTransaction: false,
            },
          ],
        };
      else return route.fulfill({ status: 404, json: {} });
      await route.fulfill({ json: data });
    });
    await page.goto("./");
    await page.getByLabel("Email", { exact: true }).fill("test@example.com");
    await page.getByLabel("Password", { exact: true }).fill("password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page
      .getByRole("button", { name: "Bank business", exact: true })
      .click();
    await expect(
      page.getByRole("tabpanel", { name: "Home", exact: true }),
    ).toBeVisible();
    await page.goto("./bank");
    await expect(
      page.getByRole("cell", { name: "Unlinked", exact: true }),
    ).toBeVisible();
    if (test.info().project.name === "mobile")
      await page
        .getByRole("complementary")
        .getByRole("button", { name: "Collapse menu", exact: true })
        .click();

    const actions = () =>
      page
        .getByRole("button", {
          name: "Transaction actions: Garden payment",
          exact: true,
        })
        .click();
    await actions();
    await expect(
      page.getByRole("button", {
        name: negative ? "View linked expense" : "View linked invoice",
        exact: true,
      }),
    ).toBeDisabled();
    await page.getByRole("button", { name: "Add note", exact: true }).click();
    await page
      .getByRole("textbox", { name: "Notes", exact: true })
      .fill("Checked with client");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("Could not save");
    await expect(
      page.getByRole("textbox", { name: "Notes", exact: true }),
    ).toHaveValue("Checked with client");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(
      page.getByRole("cell", { name: "Checked with client", exact: true }),
    ).toBeVisible();
    await actions();
    await page.getByRole("button", { name: "Link", exact: true }).click();
    await expect(page.getByRole("radio")).toHaveCount(2);
    expect(ids).toEqual([]);
    await expect(page.getByText("Best match", { exact: true })).toBeVisible();
    await page
      .getByText("View details and explanation", { exact: true })
      .first()
      .click();
    await expect(
      page.getByText("Amount matches", { exact: true }),
    ).toBeVisible();
    await page.getByRole("tab", { name: "Details", exact: true }).click();
    await expect(page.locator(".bank-link-details")).toBeVisible();
    await page.getByRole("tab", { name: "Link", exact: true }).click();
    await page.getByRole("button", { name: "Difference", exact: true }).click();
    await page.getByRole("radio").nth(1).check();
    expect(
      await page
        .getByRole("dialog")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    await page.screenshot({ path: test.info().outputPath("bank-matches.png") });
    await page.getByRole("button", { name: "Link match", exact: true }).click();
    await expect.poll(() => ids).toEqual(["inv1", "inv2"]);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await actions();
    await page.getByRole("button", { name: "Link", exact: true }).click();
    await page
      .getByRole("button", { name: "Link manually", exact: true })
      .click();
    await page.getByRole("checkbox", { name: /inv2/ }).click();
    await expect(page.getByRole("checkbox", { name: /inv2/ })).toHaveCount(0);
    await page.getByRole("checkbox", { name: /417-26/ }).check();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect.poll(() => ids).toEqual(["inv1"]);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(
      page.getByRole("cell", {
        name: negative ? "Linked expense" : "Linked invoice",
        exact: true,
      }),
    ).toBeVisible();
    await actions();
    await expect(
      page.getByRole("button", {
        name: negative ? "View linked expense" : "View linked invoice",
        exact: true,
      }),
    ).toBeEnabled();
    await page
      .getByRole("button", {
        name: negative ? "View linked expense" : "View linked invoice",
        exact: true,
      })
      .click();
    await expect(page.getByRole("dialog")).toContainText("417-26");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Close details", exact: true })
      .first()
      .click();
    await actions();
    await page
      .getByRole("button", { name: "Mark not applicable", exact: true })
      .click();
    await page.getByLabel("Reason", { exact: true }).fill("Internal transfer");
    const count = writes.length;
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByText("Not applicable (local)", { exact: true }),
    ).toBeVisible();
    expect(writes.length).toBe(count);
    await actions();
    await page
      .getByRole("button", { name: "Share in chat", exact: true })
      .click();
    await expect(
      page.getByRole("option", { name: "Finance team" }),
    ).toHaveCount(1);
    await expect(
      page.getByRole("option", { name: "General team" }),
    ).toHaveCount(0);
    await page
      .getByRole("combobox", { name: "Conversation", exact: true })
      .selectOption("c1");
    await page.getByLabel("Message", { exact: true }).fill("Please review");
    if (negative)
      await page.evaluate(
        () => (document.documentElement.dataset.theme = "dark"),
      );
    expect(
      await page
        .getByRole("dialog")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    await page.screenshot({ path: test.info().outputPath("bank-share.png") });
    await page
      .getByRole("button", { name: "Send transaction", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(writes.at(-1)?.body).toEqual({
      entryId: "e1",
      body: "Please review",
    });
    await actions();
    await expect(page.getByRole("dialog", {name:"Transaction actions",exact:true})).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await actions();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Link", exact: true })
      .click();
    await page.route("**/ai-match-suggestions", (route) =>
      route.fulfill({ status: 500, json: { error: "Unavailable" } }),
    );
    await page
      .getByRole("button", { name: "Refresh matches", exact: true })
      .click();
    await expect(page.getByRole("alert")).toContainText(
      "Could not load matches",
    );
    await expect(
      page.getByRole("button", { name: "Link match", exact: true }),
    ).toBeDisabled();
    await page
      .getByRole("button", { name: "Link manually", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("checkbox", { name: /417-26/ })
      .uncheck();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Save", exact: true })
      .click();
    await expect.poll(() => ids).toEqual([]);
    await expect(
      page.getByRole("cell", { name: "Unlinked", exact: true }),
    ).toBeVisible();
  });
