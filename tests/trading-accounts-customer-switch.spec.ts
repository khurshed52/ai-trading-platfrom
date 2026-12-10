import { expect, test } from "@playwright/test";

const userAReply =
  "You have one active trading account on the MT5 platform, account number ****1111, with a currency of USD.";
const userBReply =
  "You have two active trading accounts: an MT4 account ending in 9729 and an MT5 account ending in 9250, both denominated in USD.";

test("isolates account cards across customers and restores a singular account from history", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.context().addCookies([
    {
      name: "access_token",
      value: "test-access-token",
      url: "http://localhost:3000",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);

  let activeCustomer: "user-a" | "user-b" = "user-a";
  let accountsApiShouldFail = false;
  let userBConversationCreated = false;

  await page.route("**/api/backend/profile", (route) =>
    route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "Profile fetched successfully",
        data: {
          id: activeCustomer,
          name: activeCustomer === "user-a" ? "User A" : "User B",
          status: "APPROVED",
          customer: {
            customerFirstName: "User",
            customerLastName: activeCustomer === "user-a" ? "A" : "B",
          },
        },
      },
    }),
  );
  await page.route("**/api/backend/accounts/all", async (route) => {
    if (accountsApiShouldFail) {
      await route.fulfill({
        status: 503,
        json: {
          statusCode: 503,
          message: "Accounts are temporarily unavailable",
          data: null,
        },
      });
      return;
    }

    await route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "Accounts fetched successfully",
        data:
          activeCustomer === "user-a"
            ? [
                {
                  id: "user-a-account",
                  accountNumber: "90001111",
                  platform: "MT5",
                  currency: "USD",
                  balance: "1000000.00",
                  status: "ACTIVE",
                },
              ]
            : [
                {
                  id: "user-b-account-one",
                  accountNumber: "74079729",
                  platform: "MT4",
                  currency: "USD",
                  balance: "2000000.00",
                  status: "ACTIVE",
                },
                {
                  id: "user-b-account-two",
                  accountNumber: "33589250",
                  platform: "MT5",
                  currency: "USD",
                  balance: "3000000.00",
                  status: "ACTIVE",
                },
              ],
      },
    });
  });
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
  await page.route("**/api/ai/chat/persistent", async (route) => {
    const isUserB = activeCustomer === "user-b";
    if (isUserB) userBConversationCreated = true;

    await route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "AI response generated and saved",
        data: {
          conversationId: isUserB ? "user-b-conversation" : "user-a-conversation",
          reply: isUserB ? userBReply : userAReply,
          category: "ACCOUNT_QUERY",
          requiresLiveData: false,
          toolUsed: true,
          toolsCalled: ["get_my_trading_accounts"],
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
          items:
            activeCustomer === "user-b" && userBConversationCreated
              ? [
                  {
                    id: "user-b-conversation",
                    title: "Show my trading accounts",
                    createdAt: "2026-11-09T08:00:00.000Z",
                    updatedAt: "2026-11-09T08:00:05.000Z",
                    lastMessagePreview: userBReply,
                  },
                ]
              : [],
        },
      },
    }),
  );
  await page.route(
    "**/api/ai/conversations/user-b-conversation/messages",
    (route) =>
      route.fulfill({
        status: 200,
        json: {
          statusCode: 200,
          message: "AI conversation messages retrieved successfully",
          data: {
            conversation: {
              id: "user-b-conversation",
              title: "Show my trading accounts",
              createdAt: "2026-11-09T08:00:00.000Z",
              updatedAt: "2026-11-09T08:00:05.000Z",
            },
            messages: [
              {
                id: "user-b-message",
                role: "USER",
                content: "Show my trading accounts",
                createdAt: "2026-11-09T08:00:00.000Z",
              },
              {
                id: "user-b-assistant-message",
                role: "ASSISTANT",
                content: userBReply,
                createdAt: "2026-11-09T08:00:05.000Z",
              },
            ],
            nextCursor: null,
          },
        },
      }),
  );

  await page.goto("/tradepro-ai");
  await expect(page.getByText("User A", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Show my trading accounts" }).click();

  const accountCard = page.getByRole("region", {
    name: "Your Trading Accounts",
  });
  await expect(accountCard).toHaveCount(1);
  await expect(accountCard.getByText("1 account")).toBeVisible();
  await expect(accountCard.getByText("****1111")).toBeVisible();

  await page.evaluate(() => {
    window.dispatchEvent(new Event("tradepro:logout"));
  });
  await expect(accountCard).toHaveCount(0);

  activeCustomer = "user-b";
  await page.reload();
  await expect(page.getByText("User B", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Show my trading accounts" }).click();

  const messageLog = page.getByRole("log", {
    name: "TradePro AI messages",
  });
  await expect(accountCard).toHaveCount(1);
  await expect(accountCard.getByText("2 accounts")).toBeVisible();
  await expect(accountCard.getByText("****9729")).toBeVisible();
  await expect(accountCard.getByText("****9250")).toBeVisible();
  await expect(accountCard.getByText("MT4")).toBeVisible();
  await expect(accountCard.getByText("MT5")).toBeVisible();
  await expect(accountCard.getByText("USD")).toHaveCount(2);
  await expect(accountCard.getByText("Active")).toHaveCount(2);
  await expect(accountCard.getByText("Current account data")).toBeVisible();
  await expect(accountCard.getByRole("link", { name: "View All Accounts" })).toHaveAttribute("href", "/accounts");
  await expect(accountCard).not.toContainText("****1111");
  await expect(messageLog.getByText(userBReply)).toBeVisible();

  await page.reload();
  await page
    .locator("section")
    .filter({ has: page.getByPlaceholder("Search conversations...") })
    .getByRole("button", { name: /Show my trading accounts/ })
    .click();

  await expect(accountCard).toHaveCount(1);
  await expect(accountCard.getByText("2 accounts")).toBeVisible();
  await expect(accountCard.getByText("****9729")).toBeVisible();
  await expect(accountCard.getByText("****9250")).toBeVisible();
  await expect(accountCard).not.toContainText("****1111");
  await expect(messageLog.getByText(userBReply)).toBeVisible();

  accountsApiShouldFail = true;
  await page.reload();
  await page
    .locator("section")
    .filter({ has: page.getByPlaceholder("Search conversations...") })
    .getByRole("button", { name: /Show my trading accounts/ })
    .click();

  await expect(accountCard).toHaveCount(0);
  await expect(messageLog.getByText(userBReply)).toBeVisible();
});
