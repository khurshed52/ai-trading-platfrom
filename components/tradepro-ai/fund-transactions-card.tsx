"use client";

import { useEffect } from "react";
import Link from "next/link";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpFromLine,
  ReceiptText,
} from "lucide-react";
import { Spin } from "antd";

import { ROUTES } from "@/constants/routes";
import { useFundsTransactions } from "@/hooks/useTransactions";
import type { FundsTransaction, TransactionType } from "@/types/transactions";
import type { FundTransactionsCardRequest } from "./types";

export type AiFundTransaction = {
  transactionId: string;
  reference: string;
  type: TransactionType;
  status: string;
  amount: string;
  currency: string;
  createdAt: string;
  accountNumberMasked?: string;
  sourceAccountMasked?: string;
  destinationAccountMasked?: string;
};

type FundTransactionsCardProps = {
  transactions: AiFundTransaction[];
  totalCount: number;
  historicalContext?: boolean;
};

type FundTransactionsCardContainerProps = {
  messageId: string;
  request: FundTransactionsCardRequest;
  historicalContext?: boolean;
  onAvailabilityChange?: (messageId: string, available: boolean) => void;
};

const statusStyles: Readonly<Record<string, string>> = {
  COMPLETED: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  PENDING: "bg-amber-50 text-amber-700 ring-amber-600/15",
  FAILED: "bg-red-50 text-red-700 ring-red-600/15",
  REJECTED: "bg-red-50 text-red-700 ring-red-600/15",
  CANCELLED: "bg-slate-100 text-slate-600 ring-slate-500/15",
  PROCESSING: "bg-blue-50 text-blue-700 ring-blue-600/15",
};

function maskAccountNumber(value: string | undefined): string | undefined {
  const trailingDigits = value?.trim().match(/(\d{4})$/)?.[1];
  return trailingDigits ? `****${trailingDigits}` : undefined;
}

function isMoney(value: string): boolean {
  return /^-?\d+(?:\.\d+)?$/.test(value.trim()) && Number.isFinite(Number(value));
}

export function mapFundTransactionsToCardTransactions(
  transactions: readonly FundsTransaction[],
): AiFundTransaction[] | undefined {
  const mapped = transactions.map((transaction) => {
    const currency = transaction.currency.trim().toUpperCase();
    const status = transaction.status.trim().toUpperCase();
    const createdAt = new Date(transaction.createdAt);
    const accountNumberMasked = maskAccountNumber(transaction.account?.accountNumber);
    const sourceAccountMasked = maskAccountNumber(
      transaction.sourceAccount?.accountNumber,
    );
    const destinationAccountMasked = maskAccountNumber(
      transaction.destinationAccount?.accountNumber,
    );

    if (
      !transaction.transactionId.trim() ||
      !transaction.reference.trim() ||
      !["DEPOSIT", "WITHDRAWAL", "TRANSFER"].includes(transaction.type) ||
      !status ||
      !isMoney(transaction.amount) ||
      !/^[A-Z]{3}$/.test(currency) ||
      Number.isNaN(createdAt.getTime()) ||
      (transaction.type === "TRANSFER" &&
        (!sourceAccountMasked || !destinationAccountMasked))
    ) {
      return undefined;
    }

    return {
      transactionId: transaction.transactionId,
      reference: transaction.reference,
      type: transaction.type,
      status,
      amount: transaction.amount,
      currency,
      createdAt: transaction.createdAt,
      accountNumberMasked,
      sourceAccountMasked,
      destinationAccountMasked,
    } satisfies AiFundTransaction;
  });

  return mapped.every((transaction) => transaction !== undefined)
    ? mapped
    : undefined;
}

function formatMoney(value: string, currency: string): string {
  return `${Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${currency}`;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatLabel(value: string): string {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function TransactionIcon({ type }: { type: TransactionType }) {
  const className = "size-5";
  if (type === "DEPOSIT") return <ArrowDownToLine className={className} aria-hidden="true" />;
  if (type === "WITHDRAWAL") return <ArrowUpFromLine className={className} aria-hidden="true" />;
  return <ArrowLeftRight className={className} aria-hidden="true" />;
}

export function FundTransactionsCard({
  transactions,
  totalCount,
  historicalContext = false,
}: FundTransactionsCardProps) {
  return (
    <section
      aria-label="Fund Transactions"
      className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <header className="flex items-center justify-between gap-3 px-4 pb-2 pt-4 sm:px-5 sm:pt-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <ReceiptText size={18} aria-hidden="true" />
          </span>
          <h3 className="m-0 text-base font-semibold text-slate-950 sm:text-lg">
            {historicalContext ? "Current Fund Transactions" : "Fund Transactions"}
          </h3>
        </div>
        <span className="shrink-0 text-xs font-medium text-slate-600 sm:text-sm">
          {transactions.length} {transactions.length === 1 ? "transaction" : "transactions"}
        </span>
      </header>

      {transactions.length ? (
        <div className="space-y-2.5 p-3 pt-2 sm:p-5 sm:pt-3">
          {transactions.map((transaction) => {
            const statusClass = statusStyles[transaction.status] ??
              "bg-slate-100 text-slate-600 ring-slate-500/15";
            return (
              <article
                key={transaction.transactionId}
                className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 sm:px-4"
              >
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-white text-blue-600 ring-1 ring-slate-200">
                      <TransactionIcon type={transaction.type} />
                    </span>
                    <div className="min-w-0">
                      <p className="m-0 text-sm font-semibold text-slate-950 sm:text-base">
                        {formatLabel(transaction.type)}
                      </p>
                      <p className="m-0 mt-0.5 break-all text-xs text-slate-500">
                        {transaction.reference}
                      </p>
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${statusClass}`}>
                    {formatLabel(transaction.status)}
                  </span>
                </div>

                <div className="mt-3 flex min-w-0 flex-col gap-2 border-t border-slate-200 pt-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="min-w-0 text-xs text-slate-500">
                    {transaction.type === "TRANSFER" ? (
                      <p className="m-0 font-mono text-slate-600">
                        {transaction.sourceAccountMasked} → {transaction.destinationAccountMasked}
                      </p>
                    ) : transaction.accountNumberMasked ? (
                      <p className="m-0 font-mono text-slate-600">{transaction.accountNumberMasked}</p>
                    ) : null}
                    <p className="m-0 mt-1">{formatDate(transaction.createdAt)}</p>
                  </div>
                  <p className="m-0 break-words text-sm font-semibold text-slate-950 [overflow-wrap:anywhere] sm:text-base">
                    {formatMoney(transaction.amount, transaction.currency)}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="m-0 px-4 py-6 text-center text-sm text-slate-500">
          No fund transactions found.
        </p>
      )}

      <footer className="border-t border-slate-100 px-4 py-3 sm:px-5">
        {historicalContext ? (
          <p className="m-0 mb-2 text-right text-[10px] font-medium text-slate-400">
            Current transaction data — not a historical snapshot
          </p>
        ) : null}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="m-0 text-xs text-slate-500">
            Showing {transactions.length} of {totalCount} transactions
          </p>
          <Link
            href={ROUTES.FUNDS.HISTORY}
            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white no-underline transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
          >
            View All Transactions
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </footer>
    </section>
  );
}

export function FundTransactionsCardContainer({
  messageId,
  request,
  historicalContext = false,
  onAvailabilityChange,
}: FundTransactionsCardContainerProps) {
  const transactionsQuery = useFundsTransactions(
    { page: 1, pageSize: request.limit, filters: request.filters },
    { keepPreviousData: false },
  );

  const pagination = transactionsQuery.data?.data;
  const transactions = pagination?.pageData;
  const mappedTransactions = transactions
    ? mapFundTransactionsToCardTransactions(transactions.slice(0, request.limit))
    : undefined;

  const isAvailable =
    transactionsQuery.isSuccess && mappedTransactions !== undefined;
  useEffect(() => {
    if (!transactionsQuery.isPending) {
      onAvailabilityChange?.(messageId, isAvailable);
    }
  }, [
    isAvailable,
    messageId,
    onAvailabilityChange,
    transactionsQuery.isPending,
  ]);

  if (transactionsQuery.isPending) {
    return (
      <section aria-label="Loading fund transactions" className="flex w-full max-w-xl items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-8 shadow-sm">
        <Spin tip="Loading transactions" />
      </section>
    );
  }

  if (transactionsQuery.isError || !mappedTransactions) return null;

  return (
    <div className="w-full max-w-xl">
      <FundTransactionsCard
        transactions={mappedTransactions}
        totalCount={pagination?.dataCount ?? mappedTransactions.length}
        historicalContext={historicalContext}
      />
    </div>
  );
}
