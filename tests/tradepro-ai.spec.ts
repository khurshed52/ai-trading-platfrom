import { expect, test } from "@playwright/test";

const answerSources = [
  {
    sourceId: "withdrawal-policy-v2-page-7",
    type: "KNOWLEDGE_DOCUMENT",
    title: "TradePro Withdrawal Policy",
    version: "2.1",
    pageNumber: 7,
  },
  {
    sourceId: "withdrawal-policy-v2-page-7",
    type: "KNOWLEDGE_DOCUMENT",
    title: "TradePro Withdrawal Policy",
    version: "2.1",
    pageNumber: 7,
  },
  {
    sourceId: "account-tool-result",
    type: "TOOL_RESULT",
    description: "Authenticated trading accounts",
    version: null,
    pageNumber: null,
  },
  {
    type: "MARKET_DATA",
    provider: "Twelve Data",
    url: "https://twelvedata.com/",
    pageNumber: null,
  },
  {
    type: "NEWS",
    title: "Gold market update",
    publisher: "Market Wire",
    url: "https://example.com/gold-market-update",
    pageNumber: null,
  },
  { type: "GENERAL_KNOWLEDGE", pageNumber: null },
  { type: "NO_VERIFIED_SOURCE", pageNumber: null },
];

test("renders real account activity and uses the persistent AI endpoint", async ({
  page,
}) => {
  await page.setViewportSize({ width: 2400, height: 1100 });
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
          id: "test-user-id",
          name: "sid test",
          status: "APPROVED",
          customer: { customerFirstName: "sid", customerLastName: "test" },
        },
      },
    }),
  );
  await page.route("**/api/backend/accounts/all", (route) =>
    route.fulfill({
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
            balance: "1250.50",
            status: "ACTIVE",
          },
          {
            id: "account-two",
            accountNumber: "74077141",
            platform: "MT4",
            currency: "USD",
            balance: "50.00",
            status: "ACTIVE",
          },
          {
            id: "account-three",
            accountNumber: "55000537",
            platform: "MT5",
            currency: "USD",
            balance: "75.00",
            status: "ACTIVE",
          },
        ],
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
          dataCount: 1,
          pageCount: 1,
          pageData: [
            {
              transactionId: "transaction-one",
              reference: "DEP-REAL",
              type: "DEPOSIT",
              status: "COMPLETED",
              amount: "75",
              currency: "USD",
              convertedAmount: "75",
              convertedCurrency: "USD",
              conversion: null,
              account: null,
              sourceAccount: null,
              destinationAccount: null,
              approvalStatus: "NOT_REQUIRED",
              completedAt: "2026-10-10T09:00:00.000Z",
              createdAt: "2026-10-10T09:00:00.000Z",
            },
          ],
        },
      },
    }),
  );
  await page.route("**/api/backend/notifications/**", (route) => {
    const isUnreadCount = route.request().url().endsWith("/unread-count");

    return route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "Notifications retrieved successfully",
        data: isUnreadCount
          ? { unreadCount: 0 }
          : {
              page: 1,
              pageSize: 5,
              dataCount: 0,
              pageCount: 0,
              pageData: [],
            },
      },
    });
  });

  let aiPayload: unknown;
  let aiAcceptHeader: string | null = null;
  let aiRequestCount = 0;
  let historyRequestCount = 0;
  let refreshRequestCount = 0;
  const marketNewsSources = [
    {
      title: "Dollar steadies before central bank decision",
      publisher: "Market Wire",
      url: "https://example.com/market-news/dollar-update",
      publishedAt: "2026-11-05T11:00:00.000Z",
      imageUrl: "https://images.marketaux.com/dollar-update.jpg",
    },
    {
      title: "  DOLLAR steadies before central bank decision  ",
      publisher: " market wire ",
      url: "https://example.com/duplicate",
      publishedAt: "2026-11-05T11:00:00.000Z",
      imageUrl: "javascript:alert(1)",
    },
    {
      title: "Gold holds gains as investors assess rates",
      publisher: "Finance Daily",
      url: "https://example.com/market-news/gold-rates",
      publishedAt: "2026-11-05T10:30:00.000Z",
      imageUrl: null,
    },
    {
      title: "Asian currencies edge higher in early trade",
      publisher: "Global Markets",
      url: "https://example.com/market-news/asia-currencies",
      publishedAt: "2026-11-05T10:00:00.000Z",
      imageUrl: null,
    },
    {
      title: "Oil prices stabilize after volatile session",
      publisher: "Energy Desk",
      url: "https://example.com/market-news/oil-prices",
      publishedAt: "2026-11-05T09:30:00.000Z",
      imageUrl: null,
    },
  ];
  await page.route("**/api/auth/refresh", async (route) => {
    refreshRequestCount += 1;
    await route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "Access token refreshed successfully",
        data: null,
      },
    });
  });
  await page.route("https://images.marketaux.com/**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#dbeafe"/></svg>',
    });
  });
  await page.route("**/api/ai/chat/persistent", async (route) => {
    aiRequestCount += 1;
    aiPayload = route.request().postDataJSON();
    aiAcceptHeader = route.request().headers()["accept"] ?? null;

    if (aiRequestCount === 1) {
      await route.fulfill({
        status: 401,
        json: {
          statusCode: 401,
          code: "AUTH_REQUIRED",
          message: "Your session has expired. Please log in again.",
          data: null,
        },
      });
      return;
    }

    if (aiRequestCount === 3) {
      await route.fulfill({
        status: 200,
        contentType: "text/event-stream",
        body: [
          "event: status",
          `data: ${JSON.stringify({ stage: "generating_response" })}`,
          "",
          "event: error",
          `data: ${JSON.stringify({
            statusCode: 503,
            code: "AI_SERVICE_UNAVAILABLE",
            message:
              "The AI assistant is temporarily busy. Please wait a moment and try again.",
          })}`,
          "",
          "",
        ].join("\n"),
      });
      return;
    }

    const requestMessage = (aiPayload as { message?: unknown })?.message;
    const isPlainFollowUp = requestMessage === "Explain margin";
    const reply = isPlainFollowUp
      ? "Margin is the collateral required to open and maintain a leveraged position."
      : "You have three active trading accounts: MT5 account ****7952 (USD), MT4 account ****7141 (USD), and MT5 account ****0537 (USD).";
    const finalData = {
      conversationId: "6d5b8328-24e7-4855-933b-0dc9379c19fb",
      reply,
      category: isPlainFollowUp ? "TRADING_EDUCATION" : "ACCOUNT_QUERY",
      requiresLiveData: false,
      toolUsed: !isPlainFollowUp,
      toolsCalled: isPlainFollowUp ? [] : ["get_my_trading_accounts"],
      answerSources: isPlainFollowUp ? [] : answerSources,
      sources: [],
      marketQuote: null,
    };
    await route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      body: [
        "event: conversation",
        `data: ${JSON.stringify({ conversationId: finalData.conversationId })}`,
        "",
        "event: status",
        `data: ${JSON.stringify({ stage: "checking_account_data" })}`,
        "",
        "event: chunk",
        `data: ${JSON.stringify({ text: reply.slice(0, 58) })}`,
        "",
        "event: chunk",
        `data: ${JSON.stringify({ text: reply.slice(58) })}`,
        "",
        "event: done",
        `data: ${JSON.stringify({ data: finalData })}`,
        "",
        "",
      ].join("\n"),
    });
  });
  await page.route("**/api/ai/conversations", async (route) => {
    await route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "AI conversations retrieved successfully",
        data: {
          items:
            aiRequestCount >= 2
              ? [
                  {
                    id: "6d5b8328-24e7-4855-933b-0dc9379c19fb",
                    title: "Show my trading accounts",
                    createdAt: "2026-11-05T12:25:36.440Z",
                    updatedAt: "2026-11-05T15:57:23.355Z",
                    lastMessagePreview:
                      "You have three active trading accounts: MT5 account ****7952 (USD), MT4 account ****7141 (USD), and MT5 account ****0537 (USD).",
                  },
                  ...Array.from({ length: 12 }, (_, index) => ({
                    id: `older-conversation-${index}`,
                    title: `Older conversation ${index + 1}`,
                    createdAt: "2026-11-04T12:25:36.440Z",
                    updatedAt: "2026-11-04T15:57:23.355Z",
                    lastMessagePreview: "An older TradePro AI conversation.",
                  })),
                ]
              : [],
        },
      },
    });
  });
  await page.route(
    "**/api/ai/conversations/6d5b8328-24e7-4855-933b-0dc9379c19fb/messages",
    async (route) => {
      historyRequestCount += 1;
      await route.fulfill({
        status: 200,
        json: {
          statusCode: 200,
          message: "AI conversation messages retrieved successfully",
          data: {
            conversation: {
              id: "6d5b8328-24e7-4855-933b-0dc9379c19fb",
              title: "Show my trading accounts",
              createdAt: "2026-11-05T12:25:36.440Z",
              updatedAt: "2026-11-05T15:57:23.355Z",
            },
            messages: [
              {
                id: "backend-user-message",
                role: "USER",
                content: "Show my trading accounts",
                createdAt: "2026-11-05T12:25:36.440Z",
              },
              {
                id: "backend-assistant-message",
                role: "ASSISTANT",
                content:
                  "You have three active trading accounts: MT5 account ****7952 (USD), MT4 account ****7141 (USD), and MT5 account ****0537 (USD).",
                createdAt: "2026-11-05T12:25:41.873Z",
                answerSources,
                sources: marketNewsSources,
                marketQuote: {
                  symbol: "EUR/USD",
                  price: 1.11509,
                  currency: null,
                  changePercent: "-0.28",
                  timestamp: "2026-11-06",
                  source: "Twelve Data",
                },
              },
            ],
            nextCursor: null,
          },
        },
      });
    },
  );

  await page.goto("/tradepro-ai");

  await expect(
    page.getByRole("heading", { name: "TradePro AI", exact: true }),
  ).toBeVisible();
  await expect(
    page.locator(".ant-layout-sider .lucide-trending-up"),
  ).toBeVisible();

  const dashboardContentWidths = await page
    .locator(".tradepro-dashboard-main main > div")
    .evaluate((element) => ({
      content: element.getBoundingClientRect().width,
      parent: element.parentElement?.getBoundingClientRect().width ?? 0,
    }));
  expect(dashboardContentWidths.parent - dashboardContentWidths.content).toBeLessThan(64);

  const sidebarMenu = page.locator(".tradepro-sidebar-menu");
  const fundsMenu = sidebarMenu.locator(".ant-menu-submenu-title", {
    hasText: "Funds",
  });
  const settingsMenu = sidebarMenu.locator(".ant-menu-submenu-title", {
    hasText: "Settings",
  });
  await expect(fundsMenu.locator("xpath=..")).not.toHaveClass(
    /ant-menu-submenu-disabled/,
  );
  await fundsMenu.click();
  await expect(sidebarMenu.locator(".ant-menu-submenu-open")).toHaveCount(1);
  await settingsMenu.click();
  await expect(sidebarMenu.locator(".ant-menu-submenu-open")).toHaveCount(1);
  await expect(
    sidebarMenu.locator(".ant-menu-submenu-open > .ant-menu-submenu-title"),
  ).toContainText("Settings");

  await expect(page.getByText("33587952")).toBeVisible();
  await expect(page.getByText("+75.00 USD")).toBeVisible();
  await expect(page.getByRole("link", { name: /View Profile/ })).toHaveAttribute(
    "href",
    "/profile",
  );
  await expect(
    page.getByRole("link", { name: /Complete Verification/ }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Show my trading accounts" }).click();

  const messageLog = page.getByRole("log", {
    name: "TradePro AI messages",
  });
  await expect(
    messageLog.getByText(/You have three active trading accounts/),
  ).toBeVisible();
  const tradingAccountsCard = page.getByRole("region", {
    name: "Your Trading Accounts",
  });
  await expect(tradingAccountsCard).toHaveCount(1);
  await expect(tradingAccountsCard).toBeVisible();
  await expect(tradingAccountsCard.getByText("3 accounts")).toBeVisible();
  await expect(tradingAccountsCard.getByText("****7952")).toBeVisible();
  await expect(tradingAccountsCard.getByText("****7141")).toBeVisible();
  await expect(tradingAccountsCard.getByText("****0537")).toBeVisible();
  await expect(tradingAccountsCard.getByText("MT5")).toHaveCount(2);
  await expect(tradingAccountsCard.getByText("Active")).toHaveCount(3);
  await expect(tradingAccountsCard).not.toContainText("33587952");
  const liveAnswerSources = messageLog.getByRole("region", {
    name: "Sources",
    exact: true,
  });
  await expect(liveAnswerSources).toBeVisible();
  await expect(
    liveAnswerSources.getByText("TradePro Withdrawal Policy"),
  ).toHaveCount(1);
  await expect(liveAnswerSources.getByText("Version: 2.1")).toBeVisible();
  await expect(liveAnswerSources.getByText("Page: 7")).toBeVisible();
  await expect(liveAnswerSources.getByText("Authenticated trading accounts"))
    .toBeVisible();
  await expect(liveAnswerSources.getByText("Twelve Data")).toBeVisible();
  await expect(liveAnswerSources.getByText("Gold market update")).toBeVisible();
  await expect(liveAnswerSources.getByText("General knowledge")).toBeVisible();
  await expect(
    liveAnswerSources.getByText("No verified source available"),
  ).toBeVisible();
  await expect(liveAnswerSources).not.toContainText("TOOL_RESULT");
  await expect(liveAnswerSources).not.toContainText("KNOWLEDGE_DOCUMENT");
  await expect(liveAnswerSources).not.toContainText("NO_VERIFIED_SOURCE");
  await expect(liveAnswerSources.getByText(/^Page:/)).toHaveCount(1);
  expect(
    await liveAnswerSources.evaluate((sourceElement) => {
      const accountCard = document.querySelector(
        '[aria-label="Your Trading Accounts"]',
      );
      return Boolean(
        accountCard &&
          accountCard.compareDocumentPosition(sourceElement) &
            Node.DOCUMENT_POSITION_FOLLOWING,
      );
    }),
  ).toBe(true);
  expect(aiPayload).toMatchObject({
    message: "Show my trading accounts",
  });
  expect(aiPayload).not.toHaveProperty("history");
  expect(aiAcceptHeader).toContain("text/event-stream");
  expect(refreshRequestCount).toBe(1);
  expect(aiRequestCount).toBe(2);

  const chatInput = page.getByPlaceholder(
    "Ask anything about your trading journey...",
  );
  await chatInput.fill("Explain leverage");
  await chatInput.press("Enter");
  await expect(
    page
      .getByRole("log", { name: "TradePro AI messages" })
      .getByText(
        "The AI assistant is temporarily busy. Please wait a moment and try again.",
      ),
  ).toBeVisible();
  await expect(page.getByText(/\{"error":/)).toHaveCount(0);
  expect(aiRequestCount).toBe(3);

  await chatInput.fill("Explain margin");
  await chatInput.press("Enter");
  await expect(
    messageLog.getByText(
      "Margin is the collateral required to open and maintain a leveraged position.",
    ),
  ).toHaveCount(1);
  await expect(
    messageLog.getByRole("region", { name: "Sources", exact: true }),
  ).toHaveCount(1);
  await expect(
    page.getByRole("region", { name: "Your Trading Accounts" }),
  ).toHaveCount(1);
  expect(aiRequestCount).toBe(4);

  await expect(
    page.getByRole("link", { name: "TradePro AI", exact: true }),
  ).toHaveAttribute("href", "/tradepro-ai");

  await page.evaluate(() => {
    window.dispatchEvent(new Event("tradepro:logout"));
  });
  await page.reload();
  await expect(
    page.getByRole("button", { name: /Show my trading accounts/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Older conversation 12/ }),
  ).toHaveCount(1);
  const conversationScroller = page
    .locator(".tradepro-conversation-scrollbar:visible")
    .first();
  await expect(conversationScroller).toHaveCSS("overflow-y", "scroll");
  const conversationScrollMetrics = await conversationScroller.evaluate(
    (element) => ({
      clientHeight: element.clientHeight,
      scrollHeight: element.scrollHeight,
    }),
  );
  expect(conversationScrollMetrics.scrollHeight).toBeGreaterThan(
    conversationScrollMetrics.clientHeight,
  );

  const conversationPanel = page.locator("section").filter({
    has: page.getByPlaceholder("Search conversations..."),
  });
  await conversationPanel
    .getByRole("button", { name: /Show my trading accounts/ })
    .click();
  await expect(
    messageLog.getByText(/You have three active trading accounts/),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Market news sources" }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Market price for EUR/USD" }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Your Trading Accounts" }),
  ).toHaveCount(1);
  const restoredAnswerSources = messageLog.getByRole("region", {
    name: "Sources",
    exact: true,
  });
  await expect(restoredAnswerSources).toBeVisible();
  await expect(
    restoredAnswerSources.getByText("TradePro Withdrawal Policy"),
  ).toBeVisible();
  await expect(restoredAnswerSources.getByText("Version: 2.1")).toBeVisible();
  await expect(restoredAnswerSources.getByText("Page: 7")).toBeVisible();
  const restoredMarketPriceCard = page.getByRole("region", {
    name: "Market price for EUR/USD",
  });
  await expect(
    restoredMarketPriceCard.getByText("1.11509", { exact: true }),
  ).toBeVisible();
  await expect(
    restoredMarketPriceCard.getByText("-0.28%", { exact: true }),
  ).toBeVisible();
  const restoredMarketNews = page.getByRole("region", {
    name: "Market news sources",
  });
  await expect(
    restoredMarketNews.getByRole("link", {
      name: /Dollar steadies before central bank decision/,
    }),
  ).toHaveCount(1);
  await expect(
    restoredMarketNews.getByRole("img", {
      name: "Dollar steadies before central bank decision",
    }),
  ).toHaveAttribute(
    "src",
    "https://images.marketaux.com/dollar-update.jpg",
  );
  expect(
    await restoredAnswerSources.evaluate((sourceElement) => {
      const supplementaryLabels = [
        "Your Trading Accounts",
        "Market price for EUR/USD",
        "Market news sources",
      ];

      return supplementaryLabels.every((label) => {
        const supplementaryElement = document.querySelector(
          `[aria-label="${label}"]`,
        );
        return Boolean(
          supplementaryElement &&
            supplementaryElement.compareDocumentPosition(sourceElement) &
              Node.DOCUMENT_POSITION_FOLLOWING,
        );
      });
    }),
  ).toBe(true);
  const nextNewsButton = restoredMarketNews.getByRole("button", {
    name: "Next market news articles",
  });
  await expect(nextNewsButton).toBeVisible();
  await nextNewsButton.click();
  await expect(
    restoredMarketNews.getByRole("button", {
      name: "Previous market news articles",
    }),
  ).toBeVisible();
  expect(historyRequestCount).toBe(1);

  const conversationSearch = page.getByPlaceholder("Search conversations...");
  await conversationSearch.fill("three active trading accounts");
  await expect(
    page.getByRole("button", { name: /Show my trading accounts/ }),
  ).toBeVisible();
  await conversationSearch.fill("no saved conversation matches this");
  await expect(page.getByText("No matching conversations")).toBeVisible();
  await conversationSearch.clear();

  await page.setViewportSize({ width: 390, height: 844 });
  const conversationButton = page.getByRole("button", {
    name: "Open conversations",
  });
  await expect(conversationButton).toBeVisible();
  await conversationButton.click();
  await expect(page.locator(".ant-drawer-open")).toBeVisible();
  await expect(
    page.locator(".ant-drawer-open .ant-drawer-title"),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
});
