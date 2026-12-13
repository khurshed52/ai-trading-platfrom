"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import { Button, Input, Spin } from "antd";
import {
  History,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  UserRound,
} from "lucide-react";

import { useUserDetail } from "@/hooks/useUser";
import type {
  AiTradingAccount,
  AiTradingAccountBalance,
  TradeProAiMode,
} from "@/services/tradepro-ai.service";
import { MarketNewsCarousel } from "./market-news-carousel";
import { MarketPriceCard } from "./market-price-card";
import { TradingAccountsCard } from "./trading-accounts-card";
import { TradingAccountBalancesCard } from "./trading-account-balances-card";
import { FundTransactionsCardContainer } from "./fund-transactions-card";
import { AnswerSources } from "./answer-sources";
import { ChatModeInformation, ChatModeSelector } from "./chat-mode-controls";
import type { TradeProAiConversation } from "./types";

const { TextArea } = Input;

const MARKET_PRICE_TOOL_NAME = "get_market_price";
const TRAILING_TWELVE_DATA_ATTRIBUTIONS: ReadonlyArray<{
  pattern: RegExp;
  replacement: string;
}> = [
  {
    pattern:
      /(?:\r?\n)+\s*(?:\*\*|__)?Source:\s*Twelve Data(?:\*\*|__)?\s*\.?\s*$/i,
    replacement: "",
  },
  {
    pattern: /,\s*(?:provided by|according to)\s+Twelve Data\s*\.?\s*$/i,
    replacement: ".",
  },
  {
    pattern: /\.\s+Provided by\s+Twelve Data\s*\.?\s*$/i,
    replacement: ".",
  },
  {
    pattern: /\s+\(\s*Source:\s*Twelve Data\s*\)\s*\.?\s*$/i,
    replacement: "",
  },
];

const verifiedWelcomePrompts = [
  "Show my recent transactions",
  "Explain withdrawal status",
  "Show my trading accounts",
  "Teach me about leverage",
];

const unverifiedWelcomePrompts = [
  "Check my KYC progress",
  ...verifiedWelcomePrompts.slice(1),
];

const markdownComponents: Components = {
  p: ({ children }) => (
    <p className="mb-2 mt-0 break-words [overflow-wrap:anywhere] last:mb-0">
      {children}
    </p>
  ),
  h1: ({ children }) => (
    <h1 className="mb-2 mt-1 text-lg font-bold leading-7 text-slate-900">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mb-2 mt-3 text-base font-bold leading-6 text-slate-900 first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mb-1.5 mt-3 text-sm font-semibold text-slate-900 first:mt-0">
      {children}
    </h3>
  ),
  ol: ({ children }) => (
    <ol className="mb-2 mt-1 list-decimal space-y-1.5 pl-5 last:mb-0">
      {children}
    </ol>
  ),
  ul: ({ children }) => (
    <ul className="mb-2 mt-1 list-disc space-y-1.5 pl-5 last:mb-0">
      {children}
    </ul>
  ),
  li: ({ children }) => (
    <li className="break-words pl-0.5 [overflow-wrap:anywhere]">{children}</li>
  ),
  strong: ({ children }) => (
    <strong className="font-semibold text-slate-900">{children}</strong>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-2 border-l-2 border-blue-300 pl-3 text-slate-600">
      {children}
    </blockquote>
  ),
  a: ({ children, href }) => (
    <a
      href={href}
      className="break-words font-medium text-blue-600 underline underline-offset-2 [overflow-wrap:anywhere]"
      {...(href?.startsWith("http")
        ? { target: "_blank", rel: "noopener noreferrer" }
        : {})}
    >
      {children}
    </a>
  ),
};

const inlineMarkdownComponents: Components = {
  p: ({ children }) => <>{children}</>,
};

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => cell.trim());
}

function TableCellContent({ cell }: { cell: string }) {
  const plainValue = cell.replaceAll("**", "").trim().toUpperCase();
  const statusStyles: Record<string, string> = {
    ACTIVE: "bg-emerald-50 text-emerald-700",
    COMPLETED: "bg-emerald-50 text-emerald-700",
    PENDING: "bg-amber-50 text-amber-700",
    PROCESSING: "bg-blue-50 text-blue-700",
    FAILED: "bg-red-50 text-red-700",
    REJECTED: "bg-red-50 text-red-700",
    CANCELLED: "bg-slate-100 text-slate-600",
  };
  const statusStyle = statusStyles[plainValue];

  if (statusStyle) {
    return (
      <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusStyle}`}>
        {plainValue}
      </span>
    );
  }

  return (
    <ReactMarkdown components={inlineMarkdownComponents}>{cell}</ReactMarkdown>
  );
}

function MessageContent({ content }: { content: string }) {
  const normalizedContent = normalizeInlineOrderedLists(content);
  const lines = normalizedContent.split("\n");
  const tableStart = lines.findIndex(
    (line, index) =>
      line.trim().startsWith("|") &&
      /^\s*\|(?:\s*:?-{3,}:?\s*\|)+\s*$/.test(lines[index + 1] || ""),
  );

  if (tableStart < 0) {
    return (
      <div className="min-w-0 max-w-full break-words [overflow-wrap:anywhere]">
        <ReactMarkdown components={markdownComponents} skipHtml>
          {normalizedContent}
        </ReactMarkdown>
      </div>
    );
  }

  let tableEnd = tableStart + 2;
  while (tableEnd < lines.length && lines[tableEnd].trim().startsWith("|")) {
    tableEnd += 1;
  }

  const headings = splitTableRow(lines[tableStart]);
  const rows = lines
    .slice(tableStart + 2, tableEnd)
    .map((line) => splitTableRow(line));
  const beforeTable = lines.slice(0, tableStart).join("\n").trim();
  const afterTable = lines.slice(tableEnd).join("\n").trim();

  return (
    <div className="min-w-0 max-w-full break-words [overflow-wrap:anywhere]">
      {beforeTable ? (
        <ReactMarkdown components={markdownComponents} skipHtml>
          {beforeTable}
        </ReactMarkdown>
      ) : null}
      <div className="my-3 max-w-full overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[700px] border-collapse text-left text-xs sm:text-sm">
          <thead>
            <tr>
              {headings.map((heading) => (
                <th
                  key={heading}
                  className="border-b border-slate-200 bg-slate-50 px-3 py-2 font-medium text-slate-500"
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.join("|")}>
                {row.map((cell, index) => (
                  <td
                    key={`${index}-${cell}`}
                    className="border-b border-slate-100 px-3 py-2 last:text-slate-900"
                  >
                    <TableCellContent cell={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {afterTable ? (
        <ReactMarkdown components={markdownComponents} skipHtml>
          {afterTable}
        </ReactMarkdown>
      ) : null}
    </div>
  );
}

export function normalizeInlineOrderedLists(content: string): string {
  return content
    .split(/(```[\s\S]*?```)/g)
    .map((segment, segmentIndex) => {
      if (segmentIndex % 2 === 1) return segment;

      return segment
        .split("\n")
        .map((line) => {
          const matches = [...line.matchAll(/(^|\s)(\d{1,2})\.\s+(?=\S)/g)];
          if (matches.length < 2) return line;

          const isSequential = matches.every((match, index) =>
            index === 0 || Number(match[2]) === Number(matches[index - 1][2]) + 1,
          );
          if (!isSequential) return line;

          let normalizedLine = line;
          for (let index = matches.length - 1; index >= 0; index -= 1) {
            const match = matches[index];
            if (match.index === undefined) continue;
            const markerIndex = match.index + match[1].length;
            const hasIntroduction = index === 0 && match.index > 0;
            const separator = hasIntroduction ? "\n\n" : index > 0 ? "\n" : "";
            if (!separator) continue;

            normalizedLine =
              normalizedLine.slice(0, match.index) +
              separator +
              normalizedLine.slice(markerIndex);
          }
          return normalizedLine;
        })
        .join("\n");
    })
    .join("");
}

function isStructuredRecordBlock(block: string): boolean {
  const lines = block
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line) => line.trim());
  if (!lines.length || lines[0].trimStart().startsWith("```")) return false;

  const listMarker = /^\s*(?:[-*+]|\d{1,3}[.)])\s+\S/;
  const isList =
    listMarker.test(lines[0]) &&
    lines.every(
      (line) => listMarker.test(line) || /^\s{2,}\S/.test(line),
    );
  if (isList) return true;

  const tableSeparator = /^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*$/;
  return (
    lines.length >= 2 &&
    lines[0].includes("|") &&
    tableSeparator.test(lines[1]) &&
    lines.slice(2).every((line) => line.includes("|"))
  );
}

function isListIntroduction(block: string): boolean {
  const trimmed = block.trim();
  return (
    !trimmed.includes("\n") &&
    trimmed.endsWith(":") &&
    trimmed.split(/\s+/).length <= 24
  );
}

/**
 * Removes only Markdown list/table blocks represented by a verified structured
 * card. Prose before or after those blocks is retained so warnings and useful
 * explanations are not lost.
 */
export function getStructuredCardNarrative(content: string): string {
  const blocks = normalizeInlineOrderedLists(content)
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);
  const retainedBlocks: string[] = [];
  let removedStructuredBlock = false;

  for (const block of blocks) {
    if (removedStructuredBlock || !isStructuredRecordBlock(block)) {
      retainedBlocks.push(block);
      continue;
    }

    removedStructuredBlock = true;
    const previousBlock = retainedBlocks.at(-1);
    if (previousBlock && isListIntroduction(previousBlock)) {
      retainedBlocks.pop();
    }
  }

  return removedStructuredBlock ? retainedBlocks.join("\n\n") : content;
}

function formatStreamStatus(status?: string): string {
  if (!status?.trim()) return "Thinking…";
  const readable = status
    .trim()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[.…]+$/, "");
  return `${readable.charAt(0).toUpperCase()}${readable.slice(1)}…`;
}

function hasVerifiedMarketPriceSource(toolsCalled?: string[]): boolean {
  return toolsCalled?.includes(MARKET_PRICE_TOOL_NAME) ?? false;
}

function getVisibleAssistantContent(
  content: string,
  showMarketPriceSource: boolean,
): string {
  if (!showMarketPriceSource) return content;

  const trailingAttribution = TRAILING_TWELVE_DATA_ATTRIBUTIONS.find(
    ({ pattern }) => pattern.test(content),
  );

  return trailingAttribution
    ? content
        .replace(
          trailingAttribution.pattern,
          trailingAttribution.replacement,
        )
        .trimEnd()
    : content;
}

export function isBalanceAccountListOnlyReply(content: string): boolean {
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) return false;

  const introduction = lines[0];
  const isEmptyAccountIntroduction =
    /^You have (?:no|zero|0) active trading accounts?\.?$/i.test(introduction);
  const isBalanceIntroduction =
    /^You have (?:one|two|three|1|2|3|\d+) active trading accounts?\.?(?:\s+Here are (?:their|the) current balances:)$/i.test(
      introduction,
    );
  if (isEmptyAccountIntroduction) return lines.length === 1;
  if (!isBalanceIntroduction || lines.length < 2) return false;

  const accountBalanceRow =
    /^[-*]\s*MT[45]\s+Account\s+\([*•xX]+\d{4}\):\s*Balance\s+-?\d+(?:\.\d+)?\s+[A-Z]{3},\s*Available Balance\s+-?\d+(?:\.\d+)?\s+[A-Z]{3}$/i;
  return lines.slice(1).every((line) => accountBalanceRow.test(line));
}

type ChatWorkspaceProps = {
  chatMode: TradeProAiMode;
  conversation?: TradeProAiConversation;
  conversationError?: string;
  currentTradingAccounts?: AiTradingAccount[];
  currentTradingAccountBalances?: AiTradingAccountBalance[];
  isConversationLoading: boolean;
  isStreaming: boolean;
  onCancel: () => void;
  onModeChange: (mode: TradeProAiMode) => void;
  onOpenHistory: () => void;
  onReloadConversation: () => void;
  onRetry: (assistantMessageId: string) => Promise<void>;
  onSend: (prompt: string) => Promise<void>;
  supportAgentEnabled: boolean;
};

export function ChatWorkspace({
  chatMode,
  conversation,
  conversationError,
  currentTradingAccounts,
  currentTradingAccountBalances,
  isConversationLoading,
  isStreaming,
  onCancel,
  onModeChange,
  onOpenHistory,
  onReloadConversation,
  onRetry,
  onSend,
  supportAgentEnabled,
}: ChatWorkspaceProps) {
  const userQuery = useUserDetail();
  const [prompt, setPrompt] = useState("");
  const [unavailableFundTransactionCards, setUnavailableFundTransactionCards] =
    useState<ReadonlySet<string>>(() => new Set());
  const scrollRef = useRef<HTMLDivElement>(null);
  const isNearBottomRef = useRef(true);
  const previousConversationIdRef = useRef<string | undefined>(undefined);
  const previousStreamingRef = useRef(false);
  const isKnownUnverified =
    Boolean(userQuery.data?.data.status) &&
    userQuery.data?.data.status !== "APPROVED";
  const welcomePrompts = isKnownUnverified
    ? unverifiedWelcomePrompts
    : verifiedWelcomePrompts;

  const handleFundTransactionsAvailability = useCallback(
    (messageId: string, available: boolean) => {
      setUnavailableFundTransactionCards((current) => {
        const isUnavailable = current.has(messageId);
        if (isUnavailable === !available) return current;

        const next = new Set(current);
        if (available) next.delete(messageId);
        else next.add(messageId);
        return next;
      });
    },
    [],
  );

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;

    const conversationChanged =
      previousConversationIdRef.current !== conversation?.id;
    const streamingStarted = isStreaming && !previousStreamingRef.current;
    if (conversationChanged || streamingStarted) isNearBottomRef.current = true;

    previousConversationIdRef.current = conversation?.id;
    previousStreamingRef.current = isStreaming;
    if (!isNearBottomRef.current) return;

    const frame = window.requestAnimationFrame(() => {
      element.scrollTo({
        top: element.scrollHeight,
        behavior: isStreaming ? "auto" : "smooth",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [conversation?.id, conversation?.messages, isStreaming]);

  function handleScroll() {
    const element = scrollRef.current;
    if (!element) return;
    const distanceFromBottom =
      element.scrollHeight - element.scrollTop - element.clientHeight;
    isNearBottomRef.current = distanceFromBottom <= 96;
  }

  async function submit(nextPrompt = prompt) {
    const message = nextPrompt.trim();
    if (!message || isStreaming || isConversationLoading) return;
    setPrompt("");
    await onSend(message);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
    }
  }

  return (
    <section className="flex h-[680px] min-h-[520px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="flex min-h-[70px] flex-col gap-3 border-b border-slate-100 px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Sparkles size={19} />
          </span>
          <div className="min-w-0">
            <h2 className="m-0 truncate text-base font-semibold text-slate-950">
              {conversation?.title || "New Conversation"}
            </h2>
            <p className="m-0 text-xs text-slate-500">
              {conversation
                ? formatConversationTime(conversation.updatedAt)
                : "Secure AI guidance using your existing TradePro session"}
            </p>
          </div>
        </div>
        <div className="flex w-full shrink-0 items-center gap-2 lg:w-auto">
          <ChatModeSelector
            mode={chatMode}
            disabled={isStreaming || isConversationLoading}
            onChange={onModeChange}
            supportAgentEnabled={supportAgentEnabled}
          />
          <Button
            type="text"
            icon={<History size={17} />}
            aria-label="Open conversations"
            onClick={onOpenHistory}
            className="md:!hidden"
          />
        </div>
      </header>

      <ChatModeInformation
        mode={chatMode}
        supportAgentEnabled={supportAgentEnabled}
      />

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        role="log"
        aria-live="polite"
        aria-label="TradePro AI messages"
        className="min-h-0 flex-1 overflow-y-auto bg-slate-50/60 p-4 sm:p-5"
      >
        {isConversationLoading ? (
          <div className="flex min-h-full items-center justify-center">
            <Spin tip="Loading conversation" />
          </div>
        ) : conversationError ? (
          <div className="flex min-h-full items-center justify-center">
            <div className="max-w-sm text-center">
              <p className="font-medium text-slate-700">{conversationError}</p>
              <Button
                icon={<RefreshCw size={14} />}
                onClick={onReloadConversation}
              >
                Try again
              </Button>
            </div>
          </div>
        ) : !conversation?.messages.length ? (
          <div className="flex min-h-full items-center justify-center">
            <div className="max-w-xl text-center">
              <span className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/20">
                <Sparkles size={29} />
              </span>
              <h2 className="mb-1 mt-5 text-2xl font-bold text-slate-950">
                Welcome to TradePro AI
              </h2>
              <p className="mt-0 text-slate-500">How can I help you today?</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {welcomePrompts.map((item) => (
                  <Button key={item} onClick={() => void submit(item)}>
                    {item}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="min-w-0 max-w-full space-y-5 overflow-hidden">
            {conversation.messages.map((message, messageIndex) => {
              const isUser = message.role === "user";
              const marketQuote = isUser
                ? undefined
                : (message.marketQuote ?? undefined);
              const hasVerifiedTwelveDataSource = marketQuote
                ? marketQuote.source.trim().toLowerCase() === "twelve data"
                : !isUser && hasVerifiedMarketPriceSource(message.toolsCalled);
              const showStandaloneMarketPriceSource =
                hasVerifiedTwelveDataSource && !marketQuote;
              const showCurrentTradingAccounts =
                !isUser &&
                message.showTradingAccountsCard === true &&
                currentTradingAccounts !== undefined;
              const showCurrentTradingAccountBalances =
                !isUser &&
                message.showTradingAccountBalancesCard === true &&
                currentTradingAccountBalances !== undefined;
              const showFundTransactions =
                !isUser &&
                message.showFundTransactionsCard === true &&
                message.fundTransactionsRequest !== undefined;
              const hasAvailableStructuredCard =
                showCurrentTradingAccounts ||
                showCurrentTradingAccountBalances ||
                (showFundTransactions &&
                  !unavailableFundTransactionCards.has(message.id));
              const assistantContent = getVisibleAssistantContent(
                message.content,
                hasVerifiedTwelveDataSource,
              );
              const visibleContent = isUser
                ? message.content
                : hasAvailableStructuredCard
                  ? getStructuredCardNarrative(assistantContent)
                  : assistantContent;
              const hasVisibleContent = Boolean(visibleContent.trim());
              const hasAnswerSources =
                !isUser && Boolean(message.answerSources?.length);
              const isActiveStreamMessage =
                isStreaming &&
                !isUser &&
                messageIndex === conversation.messages.length - 1;
              const showAnswerSources =
                hasAnswerSources && !isActiveStreamMessage;
              const hasSupplementaryContent =
                Boolean(marketQuote) ||
                showCurrentTradingAccounts ||
                showCurrentTradingAccountBalances ||
                showFundTransactions ||
                (!isUser && Boolean(message.sources?.length));
              const showMessageBubble =
                hasVisibleContent ||
                isActiveStreamMessage ||
                (showAnswerSources && !hasSupplementaryContent);
              return (
                <div
                  key={message.id}
                  className={`flex min-w-0 max-w-full items-start gap-2.5 overflow-hidden ${isUser ? "justify-end" : "justify-start"}`}
                >
                  {!isUser ? (
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                      <Sparkles size={15} />
                    </span>
                  ) : null}
                  <div
                    className={
                      isUser
                        ? "order-first min-w-0 max-w-[85%]"
                        : "min-w-0 max-w-full flex-1"
                    }
                  >
                    {!isUser &&
                    message.executionMode === "SUPPORT_AGENT" ? (
                      <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-violet-700 ring-1 ring-inset ring-violet-200">
                          Support Agent
                        </span>
                        {message.intentCategory ? (
                          <span className="inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-blue-700 ring-1 ring-inset ring-blue-200">
                            Intent: {message.intentCategory}
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                    {showMessageBubble ? (
                      <div className={isUser ? "max-w-full" : "max-w-[85%]"}>
                        <div
                          className={`min-w-0 w-fit max-w-full break-words rounded-2xl px-4 py-3 text-sm leading-6 [overflow-wrap:anywhere] ${
                            isUser
                              ? "rounded-br-md bg-blue-600 text-white"
                              : "rounded-bl-md border border-slate-200 bg-white text-slate-700 shadow-sm"
                          }`}
                        >
                          {!visibleContent && isActiveStreamMessage ? (
                            <span className="flex items-center gap-2 text-slate-400">
                              <Spin size="small" />
                              {formatStreamStatus(message.streamStatus)}
                            </span>
                          ) : hasVisibleContent ? (
                            <MessageContent content={visibleContent} />
                          ) : null}
                          {showAnswerSources &&
                          !hasSupplementaryContent &&
                          message.answerSources ? (
                            <AnswerSources
                              sources={message.answerSources}
                              divided={hasVisibleContent}
                            />
                          ) : null}
                        </div>
                      </div>
                    ) : null}
                    {marketQuote ? (
                      <MarketPriceCard quote={marketQuote} />
                    ) : null}
                    {showCurrentTradingAccounts ? (
                      <TradingAccountsCard
                        accounts={currentTradingAccounts}
                        currentData
                        standalone={!hasVisibleContent}
                      />
                    ) : null}
                    {showCurrentTradingAccountBalances ? (
                      <TradingAccountBalancesCard
                        accounts={currentTradingAccountBalances}
                        currentData
                        historicalContext={
                          message.balanceCardFromHistoryReply === true
                        }
                        standalone={!hasVisibleContent}
                      />
                    ) : null}
                    {showFundTransactions && message.fundTransactionsRequest ? (
                      <div
                        className={`${hasVisibleContent ? "mt-3" : ""} ${showAnswerSources ? "[&>div>section]:!rounded-b-none [&>div>section]:!border-b-0 [&>div>section]:!shadow-none" : ""}`}
                      >
                        <FundTransactionsCardContainer
                          messageId={message.id}
                          request={message.fundTransactionsRequest}
                          historicalContext={
                            message.fundTransactionsFromHistory === true
                          }
                          onAvailabilityChange={
                            handleFundTransactionsAvailability
                          }
                        />
                      </div>
                    ) : null}
                    {!isUser && message.sources?.length ? (
                      <MarketNewsCarousel sources={message.sources} />
                    ) : null}
                    {message.failedPrompt ? (
                      <Button
                        type="link"
                        size="small"
                        icon={<RefreshCw size={13} />}
                        onClick={() => void onRetry(message.id)}
                        disabled={isStreaming}
                        className="!mt-1 !px-1"
                      >
                        Retry
                      </Button>
                    ) : null}
                    {message.source && !hasVerifiedTwelveDataSource ? (
                      <p className="mb-0 mt-1 text-[10px] text-slate-400">
                        Source: {message.source.label}
                      </p>
                    ) : null}
                    {showStandaloneMarketPriceSource ? (
                      <p className="mb-0 mt-2 w-full max-w-xl text-right text-[11px] text-slate-400">
                        Source: Twelve Data
                      </p>
                    ) : null}
                    {showAnswerSources &&
                    hasSupplementaryContent &&
                    message.answerSources ? (
                      <div className="-mt-px w-full max-w-xl rounded-b-2xl border border-slate-200 bg-white px-4 pb-4 pt-3 shadow-sm">
                        <AnswerSources sources={message.answerSources} />
                      </div>
                    ) : null}
                  </div>
                  {isUser ? (
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600">
                      <UserRound size={15} />
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="border-t border-slate-200 bg-white p-3 sm:p-4">
        <div className="flex items-end gap-2">
          <TextArea
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            onKeyDown={handleKeyDown}
            autoSize={{ minRows: 1, maxRows: 4 }}
            placeholder="Ask anything about your trading journey..."
            disabled={isStreaming || isConversationLoading}
          />
          <Button
            type={isStreaming ? "default" : "primary"}
            aria-label={isStreaming ? "Stop generating" : "Send message"}
            icon={isStreaming ? <Square size={15} /> : <Send size={17} />}
            disabled={
              isStreaming
                ? false
                : !prompt.trim() || isConversationLoading
            }
            onClick={isStreaming ? onCancel : () => void submit()}
            className="!size-11 !shrink-0"
          />
        </div>
        <p className="mb-0 mt-2 text-center text-[10px] text-slate-400">
          AI responses may be inaccurate. Financial actions always require manual navigation.
        </p>
      </div>
    </section>
  );
}

function formatConversationTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Current conversation";

  const today = new Date();
  const isToday = date.toDateString() === today.toDateString();
  const time = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);

  return isToday ? `Today, ${time}` : `${date.toLocaleDateString()}, ${time}`;
}
