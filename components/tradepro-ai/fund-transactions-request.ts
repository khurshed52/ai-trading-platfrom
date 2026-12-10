import type { FundTransactionsCardRequest } from "./types";
import type {
  TransactionStatus,
  TransactionType,
} from "@/types/transactions";

const WRITTEN_COUNTS: Readonly<Record<string, number>> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

function getRequestedLimit(prompt: string): number {
  const numericCount = prompt.match(/\b(\d{1,2})\b/)?.[1];
  const writtenCount = Object.entries(WRITTEN_COUNTS).find(([word]) =>
    new RegExp(`\\b${word}\\b`, "i").test(prompt),
  )?.[1];
  const count = numericCount ? Number(numericCount) : writtenCount;
  const asksForSingleLatestTransaction =
    /\blatest\s+(?:fund\s+)?(?:deposit|withdrawal|transfer|transaction)\b/i.test(
      prompt,
    );

  return Math.min(
    10,
    Math.max(1, count ?? (asksForSingleLatestTransaction ? 1 : 5)),
  );
}

function getTransactionType(prompt: string): TransactionType | undefined {
  if (/\bdeposits?\b/i.test(prompt)) return "DEPOSIT";
  if (/\bwithdrawals?\b/i.test(prompt)) return "WITHDRAWAL";
  if (/\btransfers?\b/i.test(prompt)) return "TRANSFER";
  return undefined;
}

function getTransactionStatus(prompt: string): TransactionStatus | undefined {
  if (/\bpending\b/i.test(prompt)) return "PENDING";
  if (/\bcompleted?\b/i.test(prompt)) return "COMPLETED";
  if (/\bfailed?\b/i.test(prompt)) return "FAILED";
  if (/\brejected?\b/i.test(prompt)) return "REJECTED";
  if (/\bcancelled?\b|\bcanceled?\b/i.test(prompt)) return "CANCELLED";
  return undefined;
}

export function deriveFundTransactionsCardRequest(
  prompt: string,
): FundTransactionsCardRequest {
  const type = getTransactionType(prompt);
  const status = getTransactionStatus(prompt);

  return {
    limit: getRequestedLimit(prompt),
    filters: {
      ...(type ? { type } : {}),
      ...(status ? { status } : {}),
    },
  };
}

