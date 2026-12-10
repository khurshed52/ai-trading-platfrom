import { Clock3, TrendingDown, TrendingUp } from "lucide-react";

import type { AiMarketQuote } from "@/services/tradepro-ai.service";

type MarketPriceCardProps = {
  quote: AiMarketQuote;
};

function formatPrice(price: number): string {
  return new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 10,
    useGrouping: true,
  }).format(price);
}

function formatTimestamp(timestamp: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(timestamp)) return timestamp;

  const date = new Date(timestamp);
  return Number.isNaN(date.getTime())
    ? timestamp
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

function getChangeDisplay(changePercent: string | number) {
  const numericChange = Number(changePercent);
  const rawChange = String(changePercent).trim().replace(/%$/, "");
  const prefix = numericChange > 0 && !rawChange.startsWith("+") ? "+" : "";

  return {
    label: `${prefix}${rawChange}%`,
    style:
      numericChange > 0
        ? "bg-emerald-50 text-emerald-700"
        : numericChange < 0
          ? "bg-red-50 text-red-600"
          : "bg-slate-100 text-slate-600",
    icon:
      numericChange > 0 ? (
        <TrendingUp size={13} aria-hidden="true" />
      ) : numericChange < 0 ? (
        <TrendingDown size={13} aria-hidden="true" />
      ) : null,
  };
}

export function MarketPriceCard({ quote }: MarketPriceCardProps) {
  const change =
    quote.changePercent === null
      ? null
      : getChangeDisplay(quote.changePercent);

  return (
    <section
      aria-label={`Market price for ${quote.symbol}`}
      className="mt-3 w-full max-w-sm overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-br from-white to-blue-50/70 shadow-sm"
    >
      <div className="flex items-start justify-between gap-4 p-4">
        <div className="min-w-0">
          <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.12em] text-blue-600">
            Latest available
          </p>
          <h3 className="mb-0 mt-1 truncate text-base font-semibold text-slate-950">
            {quote.symbol}
          </h3>
        </div>
        {change ? (
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ${change.style}`}
          >
            {change.icon}
            {change.label}
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 px-4 pb-4">
        <strong className="break-all text-2xl font-semibold tracking-tight text-slate-950">
          {formatPrice(quote.price)}
        </strong>
        {quote.currency?.trim() ? (
          <span className="text-sm font-medium text-slate-500">
            {quote.currency.trim()}
          </span>
        ) : null}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-blue-100/80 px-4 py-2.5 text-[11px] text-slate-500">
        {quote.timestamp?.trim() ? (
          <span className="inline-flex items-center gap-1.5">
            <Clock3 size={12} aria-hidden="true" />
            {formatTimestamp(quote.timestamp.trim())}
          </span>
        ) : (
          <span />
        )}
        <span className="ml-auto">Source: {quote.source.trim()}</span>
      </footer>
    </section>
  );
}
