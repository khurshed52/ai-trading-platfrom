import { expect, test, type Page } from "@playwright/test";

const supportSources = [
  {
    type: "KNOWLEDGE_DOCUMENT",
    documentId: "kyc-guide",
    chunkId: "kyc-guide-page-1",
    title: "TradePro KYC Guide",
    version: 2,
    pageNumber: 1,
    sourceUrl: "https://example.com/tradepro-kyc-guide",
  },
];

function sseEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

async function mockApplicationShell(page: Page) {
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
          id: "support-agent-user",
          name: "Support Agent User",
          status: "APPROVED",
          customer: {
            customerFirstName: "Support",
            customerLastName: "User",
          },
        },
      },
    }),
  );
  await page.route("**/api/backend/accounts/all", (route) =>
    route.fulfill({
      status: 200,
      json: { statusCode: 200, message: "OK", data: [] },
    }),
  );
  await page.route("**/api/backend/funds/transactions", (route) =>
    route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "OK",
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
        message: "OK",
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
}

test("keeps standard chat unchanged and explicitly runs the development support agent", async ({
  page,
}) => {
  await mockApplicationShell(page);

  let standardCreated = false;
  let supportCreated = false;
  const requests: Array<{
    agentHeader?: string;
    body: { message: string; conversationId?: string };
  }> = [];

  await page.route("**/api/ai/chat/persistent", async (route) => {
    const body = route.request().postDataJSON() as {
      message: string;
      conversationId?: string;
    };
    const agentHeader = route.request().headers()["x-ai-agent"];
    requests.push({ agentHeader, body });

    if (body.message === "Explain standard verification") {
      standardCreated = true;
      const finalData = {
        conversationId: "standard-conversation",
        reply: "Standard verification answer.",
        category: "KYC_GUIDANCE",
        requiresLiveData: false,
        executionMode: "STANDARD_CHAT",
        intentCategory: "OTHER",
        sources: [],
        answerSources: [],
        marketQuote: null,
      };
      await route.fulfill({
        status: 200,
        contentType: "text/event-stream",
        body:
          sseEvent("conversation", {
            conversationId: finalData.conversationId,
          }) +
          sseEvent("chunk", { text: "Standard verification " }) +
          sseEvent("chunk", { text: "draft." }) +
          sseEvent("done", { data: finalData }),
      });
      return;
    }

    if (body.message === "What documents are required for KYC?") {
      supportCreated = true;
      const finalData = {
        conversationId: "support-conversation",
        reply: "Verified support-agent KYC answer.",
        category: "KYC_GUIDANCE",
        requiresLiveData: false,
        executionMode: "SUPPORT_AGENT",
        intentCategory: "KYC",
        usage: {
          inputTokens: null,
          outputTokens: null,
          totalTokens: null,
        },
        sources: [],
        answerSources: supportSources,
        marketQuote: null,
      };
      await route.fulfill({
        status: 200,
        contentType: "text/event-stream",
        body:
          sseEvent("conversation", {
            conversationId: finalData.conversationId,
          }) +
          sseEvent("status", { stage: "verifying_evidence" }) +
          sseEvent("chunk", { text: "Unverified support draft." }) +
          sseEvent("done", { data: finalData }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      body: sseEvent("error", {
        statusCode: 422,
        code: "EVIDENCE_VERIFICATION_FAILED",
        message: "The Support Agent could not verify sufficient evidence.",
      }),
    });
  });

  await page.route("**/api/ai/conversations", (route) =>
    route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "OK",
        data: {
          items: [
            ...(supportCreated
              ? [
                  {
                    id: "support-conversation",
                    title: "What documents are required for KYC?",
                    createdAt: "2026-11-17T08:00:00.000Z",
                    updatedAt: "2026-11-17T08:00:05.000Z",
                    lastMessagePreview: "Verified support-agent KYC answer.",
                  },
                ]
              : []),
            ...(standardCreated
              ? [
                  {
                    id: "standard-conversation",
                    title: "Explain standard verification",
                    createdAt: "2026-11-17T07:00:00.000Z",
                    updatedAt: "2026-11-17T07:00:05.000Z",
                    lastMessagePreview: "Standard verification answer.",
                  },
                ]
              : []),
          ],
        },
      },
    }),
  );
  await page.route(
    "**/api/ai/conversations/support-conversation/messages",
    (route) =>
      route.fulfill({
        status: 200,
        json: {
          statusCode: 200,
          message: "OK",
          data: {
            conversation: {
              id: "support-conversation",
              title: "What documents are required for KYC?",
              createdAt: "2026-11-17T08:00:00.000Z",
              updatedAt: "2026-11-17T08:00:05.000Z",
            },
            messages: [
              {
                id: "support-user-message",
                role: "USER",
                content: "What documents are required for KYC?",
                createdAt: "2026-11-17T08:00:00.000Z",
              },
              {
                id: "support-assistant-message",
                role: "ASSISTANT",
                content: "Verified support-agent KYC answer.",
                executionMode: "SUPPORT_AGENT",
                intentCategory: "KYC",
                answerSources: supportSources,
                createdAt: "2026-11-17T08:00:05.000Z",
              },
            ],
            nextCursor: null,
          },
        },
      }),
  );

  await page.goto("/tradepro-ai");
  const modeSelector = page.getByRole("group", { name: "AI mode" });
  const standardMode = modeSelector.getByRole("button", {
    name: "Standard Chat",
  });
  const supportMode = modeSelector.getByRole("button", {
    name: "AI Support Agent",
  });
  const prompt = page.getByPlaceholder(
    "Ask anything about your trading journey...",
  );
  const send = page.getByRole("button", { name: "Send message" });
  const messageLog = page.getByRole("log", { name: "TradePro AI messages" });
  const aiAgentTooltip = page.getByRole("note", {
    name: "About TradePro AI Agent",
  });

  await expect(modeSelector).toHaveCount(1);
  await expect(aiAgentTooltip).toContainText("Meet your TradePro AI Agent.");
  await aiAgentTooltip.hover();
  await page.waitForTimeout(3_800);
  await expect(aiAgentTooltip).toContainText("Meet your TradePro AI Agent.");
  await page.mouse.move(0, 0);
  await expect(aiAgentTooltip).toContainText(
    "Your intelligent trading support companion.",
    { timeout: 5_000 },
  );
  await expect(standardMode).toHaveAttribute("aria-pressed", "true");
  await expect(supportMode).toHaveAttribute("aria-pressed", "false");
  await expect(
    page.getByLabel("Standard Chat information"),
  ).toContainText("without retrieving personal account records");
  await prompt.fill("Explain standard verification");
  await send.click();
  await expect(messageLog.getByText("Standard verification answer.")).toBeVisible();
  await expect(messageLog.getByText("Standard verification draft.")).toHaveCount(0);
  await expect(messageLog.getByText("Support Agent", { exact: true })).toHaveCount(0);
  await expect(messageLog.getByText("Intent: OTHER", { exact: true })).toHaveCount(0);
  expect(requests[0]).toEqual({
    agentHeader: undefined,
    body: { message: "Explain standard verification" },
  });

  await supportMode.click();
  await expect(aiAgentTooltip).toHaveCount(0);
  await expect(supportMode).toHaveAttribute("aria-pressed", "true");
  await expect(standardMode).toHaveAttribute("aria-pressed", "false");
  await expect(
    page.getByLabel("AI Support Agent information"),
  ).toContainText("cannot execute financial transactions");
  await expect(messageLog.getByText("Standard verification answer.")).toHaveCount(0);
  await prompt.fill("What documents are required for KYC?");
  await send.click();

  await expect(messageLog.getByText("Verified support-agent KYC answer.")).toBeVisible();
  await expect(messageLog.getByText("Unverified support draft.")).toHaveCount(0);
  await expect(messageLog.getByText("Support Agent", { exact: true })).toBeVisible();
  await expect(messageLog.getByText("Intent: KYC", { exact: true })).toBeVisible();
  const sources = messageLog.getByRole("region", { name: "Sources" });
  await expect(sources.getByText("TradePro KYC Guide")).toBeVisible();
  await expect(sources.getByText("Version: 2")).toBeVisible();
  await expect(sources.getByText("Page: 1")).toBeVisible();
  await expect(
    sources.getByRole("link", { name: /TradePro KYC Guide/ }),
  ).toHaveAttribute("href", "https://example.com/tradepro-kyc-guide");
  expect(requests[1]).toEqual({
    agentHeader: "support",
    body: { message: "What documents are required for KYC?" },
  });

  await prompt.fill("Combine unsupported evidence");
  await send.click();
  await expect(
    messageLog.getByText(/Support Agent could not verify sufficient evidence/),
  ).toBeVisible();
  await expect(supportMode).toHaveAttribute("aria-pressed", "true");
  expect(requests).toHaveLength(3);
  expect(requests[2]?.agentHeader).toBe("support");

  await page.reload();
  await expect(aiAgentTooltip).toHaveCount(0);
  await page
    .getByRole("button", { name: /What documents are required for KYC/ })
    .click();
  await expect(messageLog.getByText("Verified support-agent KYC answer.")).toBeVisible();
  await expect(messageLog.getByText("Support Agent", { exact: true })).toBeVisible();
  await expect(messageLog.getByText("Intent: KYC", { exact: true })).toBeVisible();
  await expect(supportMode).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("region", { name: "Sources" })).toBeVisible();

  for (const viewport of [
    { width: 820, height: 1_180 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(modeSelector).toBeVisible();
    await expect(standardMode).toBeVisible();
    await expect(supportMode).toBeVisible();
    await expect(
      page.getByLabel("AI Support Agent information"),
    ).toBeVisible();
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);
  }
});

test("accepts a KYC Support Agent completion without Standard Chat metadata", async ({
  page,
}) => {
  await mockApplicationShell(page);

  await page.route("**/api/ai/conversations", (route) =>
    route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "OK",
        data: { items: [] },
      },
    }),
  );

  await page.route("**/api/ai/chat/persistent", async (route) => {
    const finalData = {
      conversationId: "support-kyc-conversation",
      executionMode: "SUPPORT_AGENT",
      reply: "Your KYC status is approved.",
      usage: {
        inputTokens: null,
        outputTokens: null,
        totalTokens: null,
      },
      sources: [],
      marketQuote: null,
      answerSources: [
        {
          type: "TOOL_RESULT",
          toolName: "get_my_kyc_status",
          title: "KYC status",
          description: "TradePro account data",
        },
      ],
    };

    await route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      body:
        sseEvent("conversation", {
          conversationId: finalData.conversationId,
        }) +
        sseEvent("chunk", { text: finalData.reply }) +
        sseEvent("done", { data: finalData }),
    });
  });

  await page.goto("/tradepro-ai");
  const aiAgentTooltip = page.getByRole("note", {
    name: "About TradePro AI Agent",
  });
  await expect(aiAgentTooltip).toBeVisible();
  await page
    .getByRole("button", { name: "Dismiss AI Agent introduction" })
    .click();
  await expect(aiAgentTooltip).toHaveCount(0);
  await page.reload();
  await expect(aiAgentTooltip).toHaveCount(0);
  await page.getByRole("button", { name: "AI Support Agent" }).click();
  await page
    .getByPlaceholder("Ask anything about your trading journey...")
    .fill("What is my KYC status?");
  await page.getByRole("button", { name: "Send message" }).click();

  const messageLog = page.getByRole("log", { name: "TradePro AI messages" });
  await expect(messageLog.getByText("Your KYC status is approved.")).toBeVisible();
  await expect(messageLog.getByText("Support Agent", { exact: true })).toBeVisible();
  await expect(messageLog.getByText(/Response interrupted:/)).toHaveCount(0);
  await expect(messageLog.getByText("KYC status", { exact: true })).toBeVisible();
});

test("keeps Support Agent financial prose when structured records are unavailable", async ({
  page,
}) => {
  await mockApplicationShell(page);

  await page.route("**/api/ai/conversations", (route) =>
    route.fulfill({
      status: 200,
      json: {
        statusCode: 200,
        message: "OK",
        data: { items: [] },
      },
    }),
  );

  await page.route("**/api/ai/chat/persistent", async (route) => {
    const reply = [
      "Your recent deposits are:",
      "",
      "1. Deposit for 100.00 USD — Pending",
      "2. Deposit for 50.00 USD — Completed",
    ].join("\n");

    await route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      body:
        sseEvent("conversation", {
          conversationId: "support-financial-conversation",
        }) +
        sseEvent("chunk", { text: reply }) +
        sseEvent("done", {
          data: {
            conversationId: "support-financial-conversation",
            executionMode: "SUPPORT_AGENT",
            reply,
            usage: {
              inputTokens: null,
              outputTokens: null,
              totalTokens: null,
            },
            sources: [],
            marketQuote: null,
            answerSources: [
              {
                type: "TOOL_RESULT",
                toolName: "get_my_fund_transactions",
                title: "Fund transactions",
              },
            ],
          },
        }),
    });
  });

  await page.goto("/tradepro-ai");
  await page.getByRole("button", { name: "AI Support Agent" }).click();
  await page
    .getByPlaceholder("Ask anything about your trading journey...")
    .fill("Show my recent deposits");
  await page.getByRole("button", { name: "Send message" }).click();

  const messageLog = page.getByRole("log", { name: "TradePro AI messages" });
  await expect(messageLog.getByText("Your recent deposits are:")).toBeVisible();
  await expect(messageLog.getByText("Deposit for 100.00 USD — Pending")).toBeVisible();
  await expect(messageLog.getByText("Deposit for 50.00 USD — Completed")).toBeVisible();
  await expect(messageLog.getByRole("region", { name: "Fund Transactions" })).toHaveCount(0);
  await expect(messageLog.getByText("Fund transactions", { exact: true })).toBeVisible();
});
