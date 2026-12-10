import { expect, test } from "@playwright/test";

const balanceReply =
  "You have three active trading accounts. Here are their current balances:\n\n- MT5 Account (****7952): Balance 460.00 USD, Available Balance 110.00 USD\n- MT4 Account (****7141): Balance 78.00 USD, Available Balance 53.00 USD\n- MT5 Account (****0537): Balance 10.00 USD, Available Balance 0.00 USD";
const historicalBalanceReply =
  "Here are your current balances:\n\n- **MT5 (****7952)** — **Balance:** **460.00 USD** · **Available Balance:** **110.00 USD**\n- **MT4 (****7141)** — **Balance:** **78.00 EUR** · **Available Balance:** **53.00 EUR**\n- **MT5 (****0537)** — **Balance:** **10.00 USD** · **Available Balance:** **0.00 USD**";

async function mockAuthenticatedShell(page: import("@playwright/test").Page) {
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
          id: "balance-card-user",
          name: "Balance User",
          status: "APPROVED",
          customer: {
            customerFirstName: "Balance",
            customerLastName: "User",
          },
        },
      },
    }),
  );
  await page.route("**/api/backend/funds/transactions", (route) =>
    route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "Transactions retrieved successfully",
        data: {
          page: 1,
          pageSize: 3,
          dataCount: 0,
          pageCount: 0,
          pageData: [],
        },
      },
    }),
  );
  await page.route("**/api/backend/notifications/**", (route) =>
    route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "Notifications retrieved successfully",
        data: route.request().url().endsWith("/unread-count")
          ? { unreadCount: 0 }
          : {
              page: 1,
              pageSize: 5,
              dataCount: 0,
              pageCount: 0,
              pageData: [],
            },
      },
    }),
  );
  await page.route("**/api/ai/conversations", (route) =>
    route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "AI conversations retrieved successfully",
        data: { items: [] },
      },
    }),
  );
}

test("renders current account balances from the authenticated account API", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1400, height: 1000 });
  await mockAuthenticatedShell(page);

  let accountRequestCount = 0;
  let conversationCreated = false;
  let refreshedBalances = false;
  await page.route("**/api/backend/accounts/all", async (route) => {
    accountRequestCount += 1;
    await route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "Accounts fetched successfully",
        data: [
          {
            id: "account-one",
            accountNumber: "33587952",
            platform: "MT5",
            currency: "USD",
            balance: refreshedBalances ? "500.00" : "460.00",
            availableBalance: refreshedBalances ? "150.00" : "110.00",
            status: "ACTIVE",
          },
          {
            id: "account-two",
            accountNumber: "74077141",
            platform: "MT4",
            currency: "EUR",
            balance: "78.00",
            availableBalance: "53.00",
            status: "SUSPENDED",
          },
          {
            id: "account-three",
            accountNumber: "55000537",
            platform: "MT5",
            currency: "USD",
            balance: "10.00",
            availableBalance: "0.00",
            status: "CLOSED",
          },
        ],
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
          conversationId: "balance-conversation",
          reply: balanceReply,
          category: "ACCOUNT_QUERY",
          requiresLiveData: true,
          toolUsed: true,
          toolsCalled: ["get_my_account_balances"],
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
        message: "AI conversations retrieved successfully",
        data: {
          items: conversationCreated
            ? [
                {
                  id: "balance-conversation",
                  title: "Show my trading account balances",
                  createdAt: "2026-11-09T08:00:00.000Z",
                  updatedAt: "2026-11-09T08:00:05.000Z",
                  lastMessagePreview: historicalBalanceReply,
                },
              ]
            : [],
        },
      },
    }),
  );
  await page.route(
    "**/api/ai/conversations/balance-conversation/messages",
    (route) =>
      route.fulfill({
        status: 200,
        json: {
          statusCode: 200,
          message: "AI conversation messages retrieved successfully",
          data: {
            conversation: {
              id: "balance-conversation",
              title: "Show my trading account balances",
              createdAt: "2026-11-09T08:00:00.000Z",
              updatedAt: "2026-11-09T08:00:05.000Z",
            },
            messages: [
              {
                id: "history-user-message",
                role: "USER",
                content: "Show my trading account balances",
                createdAt: "2026-11-09T08:00:00.000Z",
              },
              {
                id: "history-assistant-message",
                role: "ASSISTANT",
                content: historicalBalanceReply,
                createdAt: "2026-11-09T08:00:05.000Z",
              },
            ],
            nextCursor: null,
          },
        },
      }),
  );

  await page.goto("/tradepro-ai");
  const prompt = page.getByPlaceholder(
    "Ask anything about your trading journey...",
  );
  await prompt.fill("Show my trading account balances");
  await page.getByRole("button", { name: "Send message" }).click();

  const card = page.getByRole("region", {
    name: "Your Trading Account Balances",
  });
  await expect(card).toBeVisible();
  await expect(card.getByText("3 accounts")).toBeVisible();
  await expect(card.getByText("****7952")).toBeVisible();
  await expect(card.getByText("****7141")).toBeVisible();
  await expect(card.getByText("****0537")).toBeVisible();
  await expect(card.getByText("460.00 USD")).toBeVisible();
  await expect(card.getByText("110.00 USD")).toBeVisible();
  await expect(card.getByText("78.00 EUR")).toBeVisible();
  await expect(card.getByText("53.00 EUR")).toBeVisible();
  await expect(card.getByText("0.00 USD", { exact: true })).toBeVisible();
  await expect(card.getByText("Active")).toBeVisible();
  await expect(card.getByText("Suspended")).toBeVisible();
  await expect(card.getByText("Closed")).toBeVisible();
  await expect(card).toContainText(
    "Available balance is not necessarily the amount eligible for withdrawal.",
  );
  await expect(card.getByRole("link", { name: "View All Accounts" })).toHaveAttribute("href", "/accounts");
  await expect(card).not.toContainText("33587952");
  await expect(
    page
      .getByRole("log", { name: "TradePro AI messages" })
      .getByText(
        "You have three active trading accounts. Here are their current balances:",
        { exact: true },
      ),
  ).toHaveCount(0);
  await prompt.fill("Show my balances again");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(
    page.getByRole("region", { name: "Your Trading Account Balances" }),
  ).toHaveCount(2);
  expect(accountRequestCount).toBe(1);

  refreshedBalances = true;
  await page.reload();
  await page
    .locator("section")
    .filter({ has: page.getByPlaceholder("Search conversations...") })
    .getByRole("button", { name: /Show my trading account balances/ })
    .click();

  const restoredCard = page.getByRole("region", {
    name: "Your Trading Account Balances",
  });
  await expect(restoredCard).toHaveCount(1);
  await expect(
    restoredCard.getByText("Current Trading Account Balances"),
  ).toBeVisible();
  await expect(restoredCard.getByText("500.00 USD")).toBeVisible();
  await expect(restoredCard.getByText("150.00 USD")).toBeVisible();
  await expect(restoredCard).toContainText(
    "Current balances — not a historical snapshot",
  );
  await expect(restoredCard.getByRole("link", { name: "View All Accounts" })).toHaveAttribute("href", "/accounts");
  await expect(
    page
      .getByRole("log", { name: "TradePro AI messages" })
      .getByText("Here are your current balances:", { exact: true }),
  ).toHaveCount(0);
  expect(accountRequestCount).toBe(2);
});

test("keeps the original AI reply when the account API fails", async ({
  page,
}) => {
  await mockAuthenticatedShell(page);
  await page.route("**/api/backend/accounts/all", (route) =>
    route.fulfill({
      status: 503,
      json: {
        statusCode: 503,
        message: "Accounts are temporarily unavailable",
        data: null,
      },
    }),
  );
  await page.route("**/api/ai/chat/persistent", (route) =>
    route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "AI response generated and saved",
        data: {
          conversationId: "fallback-conversation",
          reply: balanceReply,
          category: "ACCOUNT_QUERY",
          requiresLiveData: true,
          toolUsed: true,
          toolsCalled: ["get_my_account_balances"],
          sources: [],
          marketQuote: null,
        },
      },
    }),
  );

  await page.goto("/tradepro-ai");
  await page
    .getByPlaceholder("Ask anything about your trading journey...")
    .fill("Show my trading account balances");
  await page.getByRole("button", { name: "Send message" }).click();

  await expect(
    page.getByRole("region", { name: "Your Trading Account Balances" }),
  ).toHaveCount(0);
  await expect(
    page
      .getByRole("log", { name: "TradePro AI messages" })
      .getByText(
        "You have three active trading accounts. Here are their current balances:",
        { exact: true },
      ),
  ).toBeVisible();
});
