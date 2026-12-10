import { expect, test, type Page } from "@playwright/test";

const transactionReply =
  "Here are your latest five fund transactions:\n\n- DEP-ONE: 100.00 USD completed\n- WDR-TWO: 25.00 USD pending\n- TRF-THREE: 10.00 EUR completed\n- DEP-FOUR: 50.00 AED failed\n- WDR-FIVE: 5.00 USD rejected\n\nNote: Pending transactions are not completed yet.";

const transactions = [
  {
    transactionId: "transaction-one",
    reference: "DEP-ONE",
    type: "DEPOSIT",
    status: "COMPLETED",
    amount: "100",
    currency: "USD",
    account: { id: "account-one", accountNumber: "33587952", currency: "USD" },
    sourceAccount: null,
    destinationAccount: null,
  },
  {
    transactionId: "transaction-two",
    reference: "WDR-TWO",
    type: "WITHDRAWAL",
    status: "PENDING",
    amount: "25",
    currency: "USD",
    account: { id: "account-one", accountNumber: "33587952", currency: "USD" },
    sourceAccount: null,
    destinationAccount: null,
  },
  {
    transactionId: "transaction-three",
    reference: "TRF-THREE",
    type: "TRANSFER",
    status: "COMPLETED",
    amount: "10",
    currency: "EUR",
    account: null,
    sourceAccount: { id: "account-one", accountNumber: "33587952", currency: "USD" },
    destinationAccount: { id: "account-two", accountNumber: "74077141", currency: "EUR" },
  },
  {
    transactionId: "transaction-four",
    reference: "DEP-FOUR",
    type: "DEPOSIT",
    status: "FAILED",
    amount: "50",
    currency: "AED",
    account: { id: "account-two", accountNumber: "74077141", currency: "EUR" },
    sourceAccount: null,
    destinationAccount: null,
  },
  {
    transactionId: "transaction-five",
    reference: "WDR-FIVE",
    type: "WITHDRAWAL",
    status: "REJECTED",
    amount: "5",
    currency: "USD",
    account: { id: "account-one", accountNumber: "33587952", currency: "USD" },
    sourceAccount: null,
    destinationAccount: null,
  },
].map((transaction) => ({
  ...transaction,
  convertedAmount: transaction.amount,
  convertedCurrency: transaction.currency,
  conversion: null,
  approvalStatus: "NOT_REQUIRED",
  completedAt: null,
  createdAt: "2026-11-09T08:00:00.000Z",
}));

async function mockShell(page: Page) {
  await page.context().addCookies([
    {
      name: "access_token",
      value: "test-access-token",
      url: "http://localhost:3000",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
  await page.route("**/api/backend/profile", (route) =>
    route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "Profile fetched successfully",
        data: {
          id: "transaction-card-user",
          name: "Transaction User",
          status: "APPROVED",
          customer: { customerFirstName: "Transaction", customerLastName: "User" },
        },
      },
    }),
  );
  await page.route("**/api/backend/accounts/all", (route) =>
    route.fulfill({ status: 200, json: { statusCode: 200, message: "OK", data: [] } }),
  );
  await page.route("**/api/backend/notifications/**", (route) =>
    route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "OK",
        data: route.request().url().endsWith("/unread-count")
          ? { unreadCount: 0 }
          : { page: 1, pageSize: 5, dataCount: 0, pageCount: 0, pageData: [] },
      },
    }),
  );
}

test("renders authenticated fund transactions and restores a marked history card", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1000 });
  await mockShell(page);

  let conversationCreated = false;
  const cardRequests: Array<Record<string, unknown>> = [];
  await page.route("**/api/backend/funds/transactions", async (route) => {
    const body = route.request().postDataJSON() as {
      pageSize: number;
      filters: Record<string, unknown>;
    };
    if (body.pageSize === 5) cardRequests.push(body);
    const pageData = body.pageSize === 5 ? transactions : transactions.slice(0, 3);
    await route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "Transactions retrieved successfully",
        data: { page: 1, pageSize: body.pageSize, dataCount: pageData.length, pageCount: 1, pageData },
      },
    });
  });
  await page.route("**/api/ai/chat/persistent", async (route) => {
    conversationCreated = true;
    await route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "AI response generated and saved",
        data: {
          conversationId: "fund-conversation",
          reply: transactionReply,
          category: "ACCOUNT_QUERY",
          requiresLiveData: true,
          toolUsed: true,
          toolsCalled: ["get_my_fund_transactions"],
          answerSources: [
            {
              type: "TOOL_RESULT",
              title: "Fund transactions",
              description: "TradePro data",
            },
          ],
          sources: [],
          marketQuote: null,
        },
      },
    });
  });
  await page.route("**/api/ai/conversations", (route) =>
    route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "OK",
        data: {
          items: conversationCreated
            ? [{
                id: "fund-conversation",
                title: "Show my latest five fund transactions",
                createdAt: "2026-11-09T08:00:00.000Z",
                updatedAt: "2026-11-09T08:00:05.000Z",
                lastMessagePreview: transactionReply,
              }]
            : [],
        },
      },
    }),
  );
  await page.route("**/api/ai/conversations/fund-conversation/messages", (route) =>
    route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "OK",
        data: {
          conversation: {
            id: "fund-conversation",
            title: "Show my latest five fund transactions",
            createdAt: "2026-11-09T08:00:00.000Z",
            updatedAt: "2026-11-09T08:00:05.000Z",
          },
          messages: [
            { id: "history-user", role: "USER", content: "Show my latest five fund transactions", createdAt: "2026-11-09T08:00:00.000Z" },
            {
              id: "history-assistant",
              role: "ASSISTANT",
              content: transactionReply,
              toolsCalled: ["get_my_fund_transactions"],
              answerSources: [
                {
                  type: "TOOL_RESULT",
                  title: "Fund transactions",
                  description: "TradePro data",
                },
              ],
              createdAt: "2026-11-09T08:00:05.000Z",
            },
          ],
          nextCursor: null,
        },
      },
    }),
  );

  await page.goto("/tradepro-ai");
  await page.getByPlaceholder("Ask anything about your trading journey...").fill("Show my latest five fund transactions");
  await page.getByRole("button", { name: "Send message" }).click();

  const card = page.getByRole("region", { name: "Fund Transactions" });
  await expect(card).toBeVisible();
  await expect(card.getByText("5 transactions", { exact: true })).toBeVisible();
  await expect(card.getByText("DEP-ONE")).toBeVisible();
  await expect(card.getByText("WDR-FIVE")).toBeVisible();
  await expect(card.getByText("100.00 USD")).toBeVisible();
  await expect(card.getByText("10.00 EUR")).toBeVisible();
  await expect(card.getByText("****7952").first()).toBeVisible();
  await expect(card.getByText("****7952 → ****7141")).toBeVisible();
  await expect(card).not.toContainText("33587952");
  await expect(card.getByText("Showing 5 of 5 transactions")).toBeVisible();
  await expect(card.getByRole("link", { name: "View All Transactions" })).toHaveAttribute("href", "/funds/history");
  const messageLog = page.getByRole("log", { name: "TradePro AI messages" });
  await expect(messageLog.getByText("Note: Pending transactions are not completed yet.", { exact: true })).toBeVisible();
  await expect(messageLog.getByText("Here are your latest five fund transactions:", { exact: true })).toHaveCount(0);
  const sources = messageLog.getByRole("region", { name: "Sources" });
  await expect(sources).toBeVisible();
  await expect(sources.getByText("Fund transactions", { exact: true })).toBeVisible();
  await expect(card).toHaveCSS("border-bottom-left-radius", "0px");
  await expect(sources.locator("..")).toHaveClass(/rounded-b-2xl/);
  expect(
    await card.evaluate((cardElement) => {
      const sourceElement = cardElement
        .closest('[role="log"]')
        ?.querySelector('[aria-label="Sources"]');
      return Boolean(
        sourceElement &&
          cardElement.compareDocumentPosition(sourceElement) &
            Node.DOCUMENT_POSITION_FOLLOWING,
      );
    }),
  ).toBe(true);
  expect(cardRequests).toEqual([{ page: 1, pageSize: 5, filters: {} }]);

  await page.reload();
  await page.getByText("Show my latest five fund transactions", { exact: true }).click();
  await expect(page.getByRole("region", { name: "Fund Transactions" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Sources" })).toBeVisible();
  await expect(page.getByRole("log", { name: "TradePro AI messages" }).getByText("Here are your latest five fund transactions:", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Current transaction data — not a historical snapshot")).toBeVisible();
  await page.getByRole("link", { name: "View All Transactions" }).click();
  await expect(page).toHaveURL(/\/funds\/history$/);
});

test("keeps the saved reply when historical tool metadata is unavailable", async ({ page }) => {
  await mockShell(page);
  await page.route("**/api/backend/funds/transactions", (route) =>
    route.fulfill({
      status: 200,
      json: { statusCode: 200, message: "OK", data: { page: 1, pageSize: 3, dataCount: 0, pageCount: 0, pageData: [] } },
    }),
  );
  await page.route("**/api/ai/conversations", (route) =>
    route.fulfill({
      status: 200,
      json: { statusCode: 200, message: "OK", data: { items: [{ id: "unmarked", title: "Old transactions", createdAt: "2026-11-09T08:00:00.000Z", updatedAt: "2026-11-09T08:00:05.000Z", lastMessagePreview: transactionReply }] } },
    }),
  );
  await page.route("**/api/ai/conversations/unmarked/messages", (route) =>
    route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "OK",
        data: {
          conversation: { id: "unmarked", title: "Old transactions", createdAt: "2026-11-09T08:00:00.000Z", updatedAt: "2026-11-09T08:00:05.000Z" },
          messages: [
            { id: "user", role: "USER", content: "Show transactions", createdAt: "2026-11-09T08:00:00.000Z" },
            { id: "assistant", role: "ASSISTANT", content: transactionReply, createdAt: "2026-11-09T08:00:05.000Z" },
          ],
          nextCursor: null,
        },
      },
    }),
  );

  await page.goto("/tradepro-ai");
  await page.getByText("Old transactions", { exact: true }).click();
  await expect(page.getByRole("log", { name: "TradePro AI messages" }).getByText("Here are your latest five fund transactions:", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Fund Transactions" })).toHaveCount(0);
});

test("shows a meaningful empty-result reply with its card before and after refresh", async ({ page }) => {
  await mockShell(page);
  const reply =
    "We checked your fund transaction history and found no pending withdrawals. If you recently submitted a withdrawal request, please check your platform dashboard or contact TradePro support for assistance.";
  let conversationCreated = false;

  await page.route("**/api/backend/funds/transactions", async (route) => {
    const body = route.request().postDataJSON() as { pageSize: number };
    await route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "OK",
        data: {
          page: 1,
          pageSize: body.pageSize,
          dataCount: 0,
          pageCount: 0,
          pageData: [],
        },
      },
    });
  });
  await page.route("**/api/ai/chat/persistent", async (route) => {
    conversationCreated = true;
    await route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "OK",
        data: {
          conversationId: "pending-withdrawal-conversation",
          reply,
          category: "ACCOUNT_QUERY",
          requiresLiveData: true,
          toolUsed: true,
          toolsCalled: ["get_my_fund_transactions"],
          ragRetrievedSources: [],
        },
      },
    });
  });
  await page.route("**/api/ai/conversations", (route) =>
    route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "OK",
        data: {
          items: conversationCreated
            ? [
                {
                  id: "pending-withdrawal-conversation",
                  title: "Why is my withdrawal pending?",
                  createdAt: "2026-11-11T08:00:00.000Z",
                  updatedAt: "2026-11-11T08:00:05.000Z",
                  lastMessagePreview: reply,
                },
              ]
            : [],
        },
      },
    }),
  );
  await page.route(
    "**/api/ai/conversations/pending-withdrawal-conversation/messages",
    (route) =>
      route.fulfill({
        status: 200,
        json: {
          statusCode: 200,
          message: "OK",
          data: {
            conversation: {
              id: "pending-withdrawal-conversation",
              title: "Why is my withdrawal pending?",
              createdAt: "2026-11-11T08:00:00.000Z",
              updatedAt: "2026-11-11T08:00:05.000Z",
            },
            messages: [
              {
                id: "pending-user",
                role: "USER",
                content: "Why is my withdrawal pending?",
                createdAt: "2026-11-11T08:00:00.000Z",
              },
              {
                id: "pending-assistant",
                role: "ASSISTANT",
                content: reply,
                toolsCalled: ["get_my_fund_transactions"],
                createdAt: "2026-11-11T08:00:05.000Z",
              },
            ],
            nextCursor: null,
          },
        },
      }),
  );

  await page.goto("/tradepro-ai");
  await page
    .getByPlaceholder("Ask anything about your trading journey...")
    .fill("Why is my withdrawal pending?");
  await page.getByRole("button", { name: "Send message" }).click();

  const messageLog = page.getByRole("log", { name: "TradePro AI messages" });
  await expect(messageLog.getByText(reply, { exact: true })).toBeVisible();
  await expect(messageLog.getByRole("region", { name: "Fund Transactions" })).toBeVisible();
  await expect(messageLog.getByText("No fund transactions found.")).toBeVisible();

  await page.reload();
  await page.getByText("Why is my withdrawal pending?", { exact: true }).click();
  await expect(messageLog.getByText(reply, { exact: true })).toBeVisible();
  await expect(messageLog.getByRole("region", { name: "Fund Transactions" })).toBeVisible();
});

test("uses the requested transaction limit and filters", async ({ page }) => {
  await mockShell(page);
  const cardRequests: Array<{ pageSize: number; filters: Record<string, unknown> }> = [];
  await page.route("**/api/backend/funds/transactions", async (route) => {
    const body = route.request().postDataJSON() as {
      pageSize: number;
      filters: Record<string, unknown>;
    };
    if (body.pageSize !== 3 || Object.keys(body.filters).length) {
      cardRequests.push(body);
    }
    await route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "OK",
        data: { page: 1, pageSize: body.pageSize, dataCount: 0, pageCount: 0, pageData: [] },
      },
    });
  });
  await page.route("**/api/ai/conversations", (route) =>
    route.fulfill({ status: 200, json: { statusCode: 200, message: "OK", data: { items: [] } } }),
  );
  await page.route("**/api/ai/chat/persistent", async (route) => {
    const body = route.request().postDataJSON() as { message: string };
    await route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "OK",
        data: {
          conversationId: "filter-conversation",
          reply: `No matching transactions for: ${body.message}`,
          category: "ACCOUNT_QUERY",
          requiresLiveData: true,
          toolsCalled: ["get_my_fund_transactions"],
          sources: [],
          marketQuote: null,
        },
      },
    });
  });

  await page.goto("/tradepro-ai");
  const prompt = page.getByPlaceholder("Ask anything about your trading journey...");
  const send = page.getByRole("button", { name: "Send message" });

  await prompt.fill("Show my latest deposit only");
  await send.click();
  await expect(page.getByText("No fund transactions found.")).toBeVisible();

  await prompt.fill("Show my pending withdrawals only");
  await send.click();
  await expect(page.getByText("No fund transactions found.")).toHaveCount(2);

  await prompt.fill("Show my latest 2 transfers");
  await send.click();
  await expect(page.getByText("No fund transactions found.")).toHaveCount(3);

  expect(cardRequests).toEqual([
    { page: 1, pageSize: 1, filters: { type: "DEPOSIT" } },
    { page: 1, pageSize: 5, filters: { type: "WITHDRAWAL", status: "PENDING" } },
    { page: 1, pageSize: 2, filters: { type: "TRANSFER" } },
  ]);
});

test("falls back to the assistant reply when transaction loading fails", async ({ page }) => {
  await mockShell(page);
  await page.route("**/api/backend/funds/transactions", (route) =>
    route.fulfill({ status: 500, json: { statusCode: 500, message: "Unavailable", data: null } }),
  );
  await page.route("**/api/ai/conversations", (route) =>
    route.fulfill({ status: 200, json: { statusCode: 200, message: "OK", data: { items: [] } } }),
  );
  await page.route("**/api/ai/chat/persistent", (route) =>
    route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "OK",
        data: {
          conversationId: "failed-transactions",
          reply: transactionReply,
          category: "ACCOUNT_QUERY",
          requiresLiveData: true,
          toolsCalled: ["get_my_fund_transactions"],
          sources: [],
          marketQuote: null,
        },
      },
    }),
  );

  await page.goto("/tradepro-ai");
  await page.getByPlaceholder("Ask anything about your trading journey...").fill("Show my latest five fund transactions");
  await page.getByRole("button", { name: "Send message" }).click();
  const messageLog = page.getByRole("log", { name: "TradePro AI messages" });
  await expect(messageLog.getByText("Here are your latest five fund transactions:", { exact: true })).toBeVisible();
  await expect(messageLog.getByRole("region", { name: "Fund Transactions" })).toHaveCount(0);
});
