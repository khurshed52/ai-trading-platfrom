import { expect, test } from "@playwright/test";

import { mapTradingAccountsToCardAccounts } from "../components/tradepro-ai/trading-accounts-card";
import { mapTradingAccountsToBalanceCardAccounts } from "../components/tradepro-ai/trading-account-balances-card";
import { isBalanceAccountListOnlyReply } from "../components/tradepro-ai/chat-workspace";
import {
  getTradeProAiConversationMessages,
  isLikelyTradingAccountBalancesReply,
  isLikelyTradingAccountsReply,
} from "../services/tradepro-ai.service";
import type { TradingAccount } from "../types/accounts";

function createAccount(
  accountNumber: string,
  platform: TradingAccount["platform"],
  status = "ACTIVE",
  currency: TradingAccount["currency"] = "USD",
): TradingAccount {
  return {
    id: `${platform}-${accountNumber}`,
    accountNumber,
    platform,
    currency,
    balance: "999999.00",
    availableBalance: "500.00",
    status,
  };
}

test("maps one, two, and three current API accounts without financial data", () => {
  const oneAccount = mapTradingAccountsToCardAccounts([
    createAccount("33589250", "MT5"),
  ]);
  expect(oneAccount).toEqual([
    {
      accountNumberMasked: "****9250",
      platform: "MT5",
      currency: "USD",
      status: "ACTIVE",
    },
  ]);
  expect(JSON.stringify(oneAccount)).not.toContain("999999.00");

  const twoAccounts = mapTradingAccountsToCardAccounts([
    createAccount("74079729", "MT4"),
    createAccount("33589250", "MT5"),
  ]);
  expect(twoAccounts).toHaveLength(2);

  const threeAccounts = mapTradingAccountsToCardAccounts([
    createAccount("33587952", "MT5"),
    createAccount("74077141", "MT4", "SUSPENDED", "EUR"),
    createAccount("55000537", "MT5", "CLOSED"),
  ]);
  expect(threeAccounts).toEqual([
    expect.objectContaining({ accountNumberMasked: "****7952" }),
    expect.objectContaining({
      accountNumberMasked: "****7141",
      status: "SUSPENDED",
    }),
    expect.objectContaining({
      accountNumberMasked: "****0537",
      status: "CLOSED",
    }),
  ]);
});

test("maps current account balances without exposing full account metadata", () => {
  const oneAccount = mapTradingAccountsToBalanceCardAccounts([
    {
      ...createAccount("33589250", "MT5"),
      balance: "460",
      availableBalance: "0.00",
    },
  ]);
  expect(oneAccount).toEqual([
    {
      accountNumberMasked: "****9250",
      platform: "MT5",
      currency: "USD",
      status: "ACTIVE",
      balance: "460",
      availableBalance: "0.00",
    },
  ]);
  expect(JSON.stringify(oneAccount)).not.toContain("33589250");

  const mixedAccounts = mapTradingAccountsToBalanceCardAccounts([
    {
      ...createAccount("74079729", "MT4", "SUSPENDED", "EUR"),
      balance: "78.50",
      availableBalance: "53.25",
    },
    {
      ...createAccount("33589250", "MT5", "CLOSED"),
      balance: "10.00",
      availableBalance: "0.00",
    },
    {
      ...createAccount("33587952", "MT5"),
      balance: "460.00",
      availableBalance: "110.00",
    },
  ]);
  expect(mixedAccounts).toEqual([
    expect.objectContaining({ currency: "EUR", status: "SUSPENDED" }),
    expect.objectContaining({ status: "CLOSED", availableBalance: "0.00" }),
    expect.objectContaining({ accountNumberMasked: "****7952" }),
  ]);
});

test("rejects balance cards when the API omits required monetary fields", () => {
  const missingAvailableBalance = createAccount("33589250", "MT5");
  delete missingAvailableBalance.availableBalance;
  expect(
    mapTradingAccountsToBalanceCardAccounts([missingAvailableBalance]),
  ).toBeUndefined();

  expect(
    mapTradingAccountsToBalanceCardAccounts([
      {
        ...createAccount("33589250", "MT5"),
        balance: "not-money",
      },
    ]),
  ).toBeUndefined();
});

test("hides only a complete balance-list reply represented by the card", () => {
  const balanceList =
    "You have three active trading accounts. Here are their current balances:\n\n- MT5 Account (****7952): Balance 460.00 USD, Available Balance 110.00 USD\n- MT4 Account (****7141): Balance 78.00 USD, Available Balance 53.00 USD\n- MT5 Account (****0537): Balance 10.00 USD, Available Balance 0.00 USD";
  expect(isBalanceAccountListOnlyReply(balanceList)).toBe(true);
  expect(
    isBalanceAccountListOnlyReply(
      `${balanceList}\nBalances can change when positions move.`,
    ),
  ).toBe(false);
  expect(isBalanceAccountListOnlyReply("Explain available balance.")).toBe(
    false,
  );
});

test("uses only a persisted tool marker for historical balance cards", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = String(input);
    const hasToolMarker = url.includes("with-balance-marker");
    return new Response(
      JSON.stringify({
        statusCode: 200,
        message: "AI conversation messages retrieved successfully",
        data: {
          conversation: {
            id: hasToolMarker ? "with-balance-marker" : "without-marker",
            title: "Account balances",
            createdAt: "2026-11-09T08:00:00.000Z",
            updatedAt: "2026-11-09T08:00:05.000Z",
          },
          messages: [
            {
              id: "assistant-message",
              role: "ASSISTANT",
              content: "Your historical account balance response.",
              createdAt: "2026-11-09T08:00:05.000Z",
              ...(hasToolMarker
                ? { toolsCalled: ["get_my_account_balances"] }
                : {}),
            },
          ],
          nextCursor: null,
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  };

  try {
    const markedHistory = await getTradeProAiConversationMessages(
      "with-balance-marker",
    );
    expect(markedHistory.messages[0].showTradingAccountBalancesCard).toBe(
      true,
    );

    const unmarkedHistory = await getTradeProAiConversationMessages(
      "without-marker",
    );
    expect(
      unmarkedHistory.messages[0].showTradingAccountBalancesCard,
    ).not.toBe(true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("recognizes only explicit historical account-balance replies", () => {
  expect(
    isLikelyTradingAccountBalancesReply(
      "You have one active trading account. MT5 Account (****9250): Balance 460.00 USD, Available Balance 110.00 USD",
    ),
  ).toBe(true);
  expect(
    isLikelyTradingAccountBalancesReply(
      "Here are your current balances:\n- **MT5 (****9250)** — **Balance:** **460.00 USD** · **Available Balance:** **110.00 USD**",
    ),
  ).toBe(true);
  expect(
    isLikelyTradingAccountBalancesReply(
      "| Account | Balance | Available Balance |\n| --- | --- | --- |\n| MT5 (\\*\\*\\*\\*9250) | 460.00 USD | 110.00 USD |",
    ),
  ).toBe(true);
  expect(
    isLikelyTradingAccountBalancesReply(
      "Available balance is the amount that remains after pending transactions.",
    ),
  ).toBe(false);
  expect(
    isLikelyTradingAccountBalancesReply(
      "Your MT5 account ****9250 has a Balance 460.00 USD.",
    ),
  ).toBe(false);
  expect(
    isLikelyTradingAccountBalancesReply(
      "Trading account balances are affected by open positions and market movements.",
    ),
  ).toBe(false);
});

test("rejects an incomplete account API result instead of exposing it", () => {
  expect(
    mapTradingAccountsToCardAccounts([
      createAccount("not-an-account-number", "MT5"),
    ]),
  ).toBeUndefined();
  expect(
    mapTradingAccountsToCardAccounts([
      createAccount("33589250", "MT5", "PENDING"),
    ]),
  ).toBeUndefined();
});

test("recognizes account-history markers without parsing card data from prose", () => {
  expect(isLikelyTradingAccountsReply("MT5 account ****9250 (USD)")).toBe(
    true,
  );
  expect(
    isLikelyTradingAccountsReply(
      "You have two active trading accounts: an MT4 account ending in 9729 and an MT5 account ending in 9250, both denominated in USD.",
    ),
  ).toBe(true);
  expect(isLikelyTradingAccountsReply("What is the latest EUR/USD price?")).toBe(
    false,
  );
  expect(isLikelyTradingAccountsReply("Please explain KYC status.")).toBe(false);
});
