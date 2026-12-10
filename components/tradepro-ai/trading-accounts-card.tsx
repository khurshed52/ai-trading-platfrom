import Link from "next/link";
import { ArrowRight, WalletCards } from "lucide-react";

import { ROUTES } from "@/constants/routes";
import type { AiTradingAccount } from "@/services/tradepro-ai.service";
import type { TradingAccount } from "@/types/accounts";

type TradingAccountsCardProps = {
  accounts: AiTradingAccount[];
  currentData?: boolean;
  standalone?: boolean;
};

const statusStyles: Record<AiTradingAccount["status"], string> = {
  ACTIVE: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  SUSPENDED: "bg-amber-50 text-amber-700 ring-amber-600/15",
  CLOSED: "bg-slate-100 text-slate-600 ring-slate-500/15",
};

function formatStatus(status: AiTradingAccount["status"]): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

export function mapTradingAccountsToCardAccounts(
  accounts: readonly TradingAccount[],
): AiTradingAccount[] | undefined {
  const mappedAccounts = accounts.map((account) => {
    const accountSuffix = account.accountNumber.trim().match(/(\d{4})$/)?.[1];
    const status = account.status.trim().toUpperCase();
    if (
      !accountSuffix ||
      (account.platform !== "MT4" && account.platform !== "MT5") ||
      !/^[A-Z]{3}$/.test(account.currency) ||
      (status !== "ACTIVE" && status !== "SUSPENDED" && status !== "CLOSED")
    ) {
      return undefined;
    }

    return {
      accountNumberMasked: `****${accountSuffix}`,
      platform: account.platform,
      currency: account.currency,
      status,
    } satisfies AiTradingAccount;
  });

  return mappedAccounts.every((account) => account !== undefined)
    ? mappedAccounts
    : undefined;
}

export function TradingAccountsCard({
  accounts,
  currentData = false,
  standalone = false,
}: TradingAccountsCardProps) {
  return (
    <section
      aria-label="Your Trading Accounts"
      className={`${standalone ? "mt-0" : "mt-3"} w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm`}
    >
      <header className="flex items-center justify-between gap-3 px-4 pb-2 pt-4 sm:px-5 sm:pt-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <WalletCards size={18} aria-hidden="true" />
          </span>
          <h3 className="m-0 truncate text-base font-semibold text-slate-950 sm:text-lg">
            Your Trading Accounts
          </h3>
        </div>
        <span className="shrink-0 text-xs font-medium text-slate-600 sm:text-sm">
          {accounts.length} {accounts.length === 1 ? "account" : "accounts"}
        </span>
      </header>

      {accounts.length ? (
        <div className="space-y-2.5 p-3 pt-2 sm:p-5 sm:pt-3">
          {accounts.map((account, index) => (
            <article
              key={`${account.platform}-${account.accountNumberMasked}-${index}`}
              className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 sm:px-4"
            >
              <div className="min-w-0">
                <p className="m-0 break-words text-sm font-semibold text-slate-950 [overflow-wrap:anywhere] sm:text-base">
                  Account <span className="font-mono">{account.accountNumberMasked}</span>
                </p>
                <div className="mt-1 flex items-center gap-2 text-xs font-medium text-slate-500 sm:text-sm">
                  <span>{account.platform}</span>
                  <span aria-hidden="true">•</span>
                  <span>{account.currency}</span>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset sm:text-sm ${statusStyles[account.status]}`}
              >
                {formatStatus(account.status)}
              </span>
            </article>
          ))}
        </div>
      ) : (
        <p className="m-0 px-4 py-6 text-center text-sm text-slate-500">
          No trading accounts found.
        </p>
      )}
      <footer className="flex flex-col gap-2 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        {currentData ? (
          <p className="m-0 text-[10px] font-medium text-slate-400">
            Current account data
          </p>
        ) : (
          <span aria-hidden="true" />
        )}
        <Link
          href={ROUTES.ACCOUNTS.ROOT}
          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white no-underline transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
        >
          View All Accounts
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </footer>
    </section>
  );
}
