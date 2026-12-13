export class AiChatRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "AiChatRequestError";
  }
}

export type TradeProAiUsage = {
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  thoughtsTokens?: number | null;
};

export type TradeProAiMode = "standard" | "support";

export type TradeProAiExecutionMode = "STANDARD_CHAT" | "SUPPORT_AGENT";

export type TradeProAiIntentCategory =
  | "DEPOSIT"
  | "WITHDRAWAL"
  | "KYC"
  | "BALANCE"
  | "ACCOUNT_ACCESS"
  | "OTHER";

export type AiNewsSource = {
  title: string;
  publisher: string | null;
  url: string;
  publishedAt: string;
  imageUrl?: string | null;
};

export type AiAnswerSource = {
  id?: string | null;
  sourceId?: string | null;
  documentId?: string | null;
  chunkId?: string | null;
  type?: string;
  sourceType?: string;
  title?: string | null;
  documentTitle?: string | null;
  description?: string | null;
  version?: string | number | null;
  documentVersion?: string | number | null;
  pageNumber?: number | null;
  label?: string | null;
  name?: string | null;
  sourceName?: string | null;
  provider?: string | null;
  publisher?: string | null;
  toolName?: string | null;
  url?: string | null;
  sourceUrl?: string | null;
};

export type AiMarketQuote = {
  symbol: string;
  price: number;
  currency: string | null;
  changePercent: string | number | null;
  timestamp: string | null;
  source: string;
};

export type AiTradingAccount = {
  accountNumberMasked: string;
  platform: "MT4" | "MT5";
  currency: string;
  status: "ACTIVE" | "SUSPENDED" | "CLOSED";
};

export type AiTradingAccountBalance = AiTradingAccount & {
  balance: string;
  availableBalance: string;
};

export type PersistentTradeProAiResult = {
  conversationId: string;
  reply: string;
  category?: string;
  requiresLiveData?: boolean;
  usage?: TradeProAiUsage;
  executionMode?: TradeProAiExecutionMode;
  intentCategory?: TradeProAiIntentCategory;
  sources?: AiNewsSource[];
  answerSources?: AiAnswerSource[];
  toolsCalled?: string[];
  marketQuote?: AiMarketQuote | null;
  tradingAccounts?: AiTradingAccount[] | null;
  showTradingAccountsCard?: boolean;
  showTradingAccountBalancesCard?: boolean;
  balanceCardFromHistoryReply?: boolean;
  showFundTransactionsCard?: boolean;
};

export type TradeProAiConversationSummary = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  lastMessagePreview: string;
};

export type TradeProAiHistoryMessage = {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  createdAt: string;
  executionMode?: TradeProAiExecutionMode;
  intentCategory?: TradeProAiIntentCategory;
  sources?: AiNewsSource[];
  answerSources?: AiAnswerSource[];
  toolsCalled?: string[];
  marketQuote?: AiMarketQuote | null;
  tradingAccounts?: AiTradingAccount[] | null;
  showTradingAccountsCard?: boolean;
  showTradingAccountBalancesCard?: boolean;
  balanceCardFromHistoryReply?: boolean;
  showFundTransactionsCard?: boolean;
};

export type TradeProAiConversationHistory = {
  conversation: Omit<TradeProAiConversationSummary, "lastMessagePreview">;
  messages: TradeProAiHistoryMessage[];
  nextCursor: string | null;
};

type PersistentTradeProAiRequest = {
  message: string;
  conversationId?: string;
  mode?: TradeProAiMode;
  signal?: AbortSignal;
};

type StreamPersistentTradeProAiRequest = PersistentTradeProAiRequest & {
  onChunk?: (chunk: string) => void;
  onConversation?: (conversationId: string) => void;
  onStatus?: (status: string) => void;
};

type ApiEnvelope = {
  statusCode: number;
  message: string;
  data: unknown;
  code?: string;
};

type RefreshResponse = {
  statusCode?: number;
};

export const TRADING_ACCOUNTS_TOOL_NAME = "get_my_trading_accounts";
export const TRADING_ACCOUNT_BALANCES_TOOL_NAME = "get_my_account_balances";
export const FUND_TRANSACTIONS_TOOL_NAME = "get_my_fund_transactions";

function isSuccessfulStatus(statusCode: number): boolean {
  return statusCode === 100 || (statusCode >= 200 && statusCode < 300);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}

function isApiEnvelope(value: unknown): value is ApiEnvelope {
  return (
    isRecord(value) &&
    typeof value.statusCode === "number" &&
    typeof value.message === "string" &&
    "data" in value &&
    (value.code === undefined || typeof value.code === "string")
  );
}

function isPersistentResult(value: unknown): value is PersistentTradeProAiResult {
  if (!isRecord(value)) return false;

  const hasValidCommonMetadata =
    typeof value.conversationId === "string" &&
    Boolean(value.conversationId.trim()) &&
    typeof value.reply === "string" &&
    Boolean(value.reply.trim()) &&
    isOptionalExecutionMode(value.executionMode) &&
    isOptionalUsage(value.usage) &&
    isOptionalNewsSources(value.sources) &&
    isOptionalAnswerSources(value.answerSources) &&
    isOptionalStringArray(value.toolsCalled) &&
    isOptionalMarketQuote(value.marketQuote) &&
    isOptionalTradingAccounts(value.tradingAccounts);

  if (!hasValidCommonMetadata) return false;

  if (value.executionMode === "SUPPORT_AGENT") return true;

  return (
    typeof value.category === "string" &&
    Boolean(value.category.trim()) &&
    typeof value.requiresLiveData === "boolean"
  );
}

function isUsage(value: unknown): value is TradeProAiUsage {
  return (
    isRecord(value) &&
    isNullableFiniteNumber(value.inputTokens) &&
    isNullableFiniteNumber(value.outputTokens) &&
    isNullableFiniteNumber(value.totalTokens) &&
    (value.thoughtsTokens === undefined ||
      value.thoughtsTokens === null ||
      typeof value.thoughtsTokens === "number")
  );
}

function isNullableFiniteNumber(value: unknown): boolean {
  return value === null ||
    (typeof value === "number" && Number.isFinite(value));
}

function isOptionalExecutionMode(
  value: unknown,
): value is TradeProAiExecutionMode | undefined {
  return value === undefined ||
    value === "STANDARD_CHAT" ||
    value === "SUPPORT_AGENT";
}

function isIntentCategory(value: unknown): value is TradeProAiIntentCategory {
  return (
    value === "DEPOSIT" ||
    value === "WITHDRAWAL" ||
    value === "KYC" ||
    value === "BALANCE" ||
    value === "ACCOUNT_ACCESS" ||
    value === "OTHER"
  );
}

function isOptionalUsage(value: unknown): value is TradeProAiUsage | undefined {
  return value === undefined || isUsage(value);
}

function isNewsSource(value: unknown): value is AiNewsSource {
  return (
    isRecord(value) &&
    typeof value.title === "string" &&
    (value.publisher === null ||
      value.publisher === undefined ||
      typeof value.publisher === "string") &&
    typeof value.url === "string" &&
    typeof value.publishedAt === "string" &&
    (value.imageUrl === null ||
      value.imageUrl === undefined ||
      typeof value.imageUrl === "string")
  );
}

function isOptionalNewsSources(value: unknown): value is AiNewsSource[] | undefined {
  return value === undefined ||
    (Array.isArray(value) && value.every(isNewsSource));
}

function isNullableString(value: unknown): boolean {
  return value === undefined || value === null || typeof value === "string";
}

function isNullableVersion(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    typeof value === "string" ||
    (typeof value === "number" && Number.isFinite(value))
  );
}

function isAnswerSource(value: unknown): value is AiAnswerSource {
  if (!isRecord(value)) return false;

  const hasSourceType =
    (typeof value.type === "string" && Boolean(value.type.trim())) ||
    (typeof value.sourceType === "string" && Boolean(value.sourceType.trim()));

  return (
    hasSourceType &&
    isNullableString(value.id) &&
    isNullableString(value.sourceId) &&
    isNullableString(value.documentId) &&
    isNullableString(value.chunkId) &&
    isNullableString(value.title) &&
    isNullableString(value.documentTitle) &&
    isNullableString(value.description) &&
    isNullableVersion(value.version) &&
    isNullableVersion(value.documentVersion) &&
    (value.pageNumber === undefined ||
      value.pageNumber === null ||
      (typeof value.pageNumber === "number" &&
        Number.isFinite(value.pageNumber))) &&
    isNullableString(value.label) &&
    isNullableString(value.name) &&
    isNullableString(value.sourceName) &&
    isNullableString(value.provider) &&
    isNullableString(value.publisher) &&
    isNullableString(value.toolName) &&
    isNullableString(value.url) &&
    isNullableString(value.sourceUrl)
  );
}

function isOptionalAnswerSources(
  value: unknown,
): value is AiAnswerSource[] | undefined {
  return (
    value === undefined ||
    (Array.isArray(value) && value.every(isAnswerSource))
  );
}

function isOptionalStringArray(value: unknown): value is string[] | undefined {
  return value === undefined ||
    (Array.isArray(value) && value.every((item) => typeof item === "string"));
}

function isMarketQuote(value: unknown): value is AiMarketQuote {
  if (!isRecord(value)) return false;

  const validChangePercent =
    value.changePercent === null ||
    (typeof value.changePercent === "number" &&
      Number.isFinite(value.changePercent)) ||
    (typeof value.changePercent === "string" &&
      value.changePercent.trim() !== "" &&
      Number.isFinite(Number(value.changePercent)));

  return (
    typeof value.symbol === "string" &&
    Boolean(value.symbol.trim()) &&
    typeof value.price === "number" &&
    Number.isFinite(value.price) &&
    (value.currency === null || typeof value.currency === "string") &&
    validChangePercent &&
    (value.timestamp === null || typeof value.timestamp === "string") &&
    typeof value.source === "string" &&
    Boolean(value.source.trim())
  );
}

function isOptionalMarketQuote(
  value: unknown,
): value is AiMarketQuote | null | undefined {
  return value === undefined || value === null || isMarketQuote(value);
}

function isTradingAccount(value: unknown): value is AiTradingAccount {
  const maskedAccountNumber = isRecord(value) &&
    typeof value.accountNumberMasked === "string"
    ? value.accountNumberMasked.trim()
    : "";

  return (
    isRecord(value) &&
    Boolean(maskedAccountNumber) &&
    /^[*•xX]+\d{4}$/.test(maskedAccountNumber) &&
    (value.platform === "MT4" || value.platform === "MT5") &&
    typeof value.currency === "string" &&
    /^[A-Z]{3}$/.test(value.currency.trim()) &&
    (value.status === "ACTIVE" ||
      value.status === "SUSPENDED" ||
      value.status === "CLOSED")
  );
}

export function isLikelyTradingAccountsReply(reply: string): boolean {
  const mentionsAccount =
    /\btrading accounts?\b/i.test(reply) ||
    /\bMT[45]\s+accounts?\b/i.test(reply);
  const mentionsPlatform = /\bMT[45]\b/i.test(reply);
  const mentionsAccountIdentifier =
    /[*•xX]+\d{4}\b/.test(reply) ||
    /\bending\s+in\s+\d{4}\b/i.test(reply);

  return mentionsAccount && mentionsPlatform && mentionsAccountIdentifier;
}

export function isLikelyTradingAccountBalancesReply(reply: string): boolean {
  const detectionText = reply.replace(/\\([*_`])/g, "$1");
  const hasMaskedAccount = /(?:[*•xX]{4,}|\*{4,})\s*\d{4}\b/.test(
    detectionText,
  );
  const mentionsPlatform = /\bMT[45]\b/i.test(detectionText);
  const mentionsTradingAccount =
    /\b(?:trading\s+)?accounts?\b/i.test(detectionText) ||
    (mentionsPlatform && hasMaskedAccount);
  const moneyWithCurrency =
    "[\\s*_`$€£]*-?\\d+(?:[,.]\\d+)*[\\s*_`]+[A-Z]{3}\\b";
  const hasAccountBalance = new RegExp(
    `(?:^|[\\n,;:–—-])\\s*(?:\\*{0,2})?(?:account\\s+|total\\s+)?balance(?:\\*{0,2})?\\s*(?::|is|of|–|—|-)?${moneyWithCurrency}`,
    "im",
  ).test(detectionText);
  const hasAvailableBalance = new RegExp(
    `\\bavailable(?:\\s+to\\s+withdraw)?\\s+balance(?:\\*{0,2})?\\s*(?::|is|of|–|—|-)?${moneyWithCurrency}`,
    "i",
  ).test(detectionText);
  const hasBalanceTableHeaders =
    /\|[^\n]*\bbalance\b[^\n]*\|[^\n]*\bavailable\s+balance\b[^\n]*\|/i.test(
      detectionText,
    );
  const moneyValues = /-?\d+(?:[,.]\d+)*[\s*_`]+[A-Z]{3}\b/gi;
  const hasBalanceTableRow = detectionText.split(/\r?\n/).some((line) => {
    const moneyMatches = line.match(moneyValues) ?? [];
    return (
      /\bMT[45]\b/i.test(line) &&
      /(?:[*•xX]{4,}|\*{4,})\s*\d{4}\b/.test(line) &&
      moneyMatches.length >= 2
    );
  });
  const hasExplicitBalanceValues =
    (hasAccountBalance && hasAvailableBalance) ||
    (hasBalanceTableHeaders && hasBalanceTableRow);

  return (
    mentionsTradingAccount &&
    mentionsPlatform &&
    hasMaskedAccount &&
    hasExplicitBalanceValues
  );
}

function normalizePersistentResult(
  result: PersistentTradeProAiResult,
): PersistentTradeProAiResult {
  return {
    ...result,
    intentCategory: isIntentCategory(result.intentCategory)
      ? result.intentCategory
      : undefined,
    showTradingAccountsCard:
      result.toolsCalled?.includes(TRADING_ACCOUNTS_TOOL_NAME) ||
      result.tradingAccounts != null,
    showTradingAccountBalancesCard: result.toolsCalled?.includes(
      TRADING_ACCOUNT_BALANCES_TOOL_NAME,
    ),
    showFundTransactionsCard: result.toolsCalled?.includes(
      FUND_TRANSACTIONS_TOOL_NAME,
    ),
  };
}

function normalizeHistoryMessage(
  message: TradeProAiHistoryMessage,
): TradeProAiHistoryMessage {
  const balanceCardFromHistoryReply =
    message.role === "ASSISTANT" &&
    !message.toolsCalled?.includes(TRADING_ACCOUNT_BALANCES_TOOL_NAME) &&
    isLikelyTradingAccountBalancesReply(message.content);

  return {
    ...message,
    intentCategory: isIntentCategory(message.intentCategory)
      ? message.intentCategory
      : undefined,
    showTradingAccountsCard:
      message.role === "ASSISTANT" &&
      (message.toolsCalled?.includes(TRADING_ACCOUNTS_TOOL_NAME) ||
        message.tradingAccounts != null ||
        isLikelyTradingAccountsReply(message.content)),
    showTradingAccountBalancesCard:
      message.role === "ASSISTANT" &&
      (message.toolsCalled?.includes(TRADING_ACCOUNT_BALANCES_TOOL_NAME) ||
        balanceCardFromHistoryReply),
    balanceCardFromHistoryReply,
    showFundTransactionsCard:
      message.role === "ASSISTANT" &&
      message.toolsCalled?.includes(FUND_TRANSACTIONS_TOOL_NAME),
  };
}

function isOptionalTradingAccounts(
  value: unknown,
): value is AiTradingAccount[] | null | undefined {
  return (
    value === undefined ||
    value === null ||
    (Array.isArray(value) && value.every(isTradingAccount))
  );
}

function isConversationSummary(
  value: unknown,
): value is TradeProAiConversationSummary {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    Boolean(value.id.trim()) &&
    typeof value.title === "string" &&
    typeof value.createdAt === "string" &&
    isOptionalExecutionMode(value.executionMode) &&
    typeof value.updatedAt === "string" &&
    typeof value.lastMessagePreview === "string"
  );
}

function isHistoryMessage(value: unknown): value is TradeProAiHistoryMessage {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    (value.role === "USER" || value.role === "ASSISTANT") &&
    typeof value.content === "string" &&
    typeof value.createdAt === "string" &&
    isOptionalNewsSources(value.sources) &&
    isOptionalAnswerSources(value.answerSources) &&
    isOptionalStringArray(value.toolsCalled) &&
    isOptionalMarketQuote(value.marketQuote) &&
    isOptionalTradingAccounts(value.tradingAccounts)
  );
}

function isConversationHistory(
  value: unknown,
): value is TradeProAiConversationHistory {
  if (!isRecord(value) || !isRecord(value.conversation)) return false;

  return (
    typeof value.conversation.id === "string" &&
    typeof value.conversation.title === "string" &&
    typeof value.conversation.createdAt === "string" &&
    typeof value.conversation.updatedAt === "string" &&
    Array.isArray(value.messages) &&
    value.messages.every(isHistoryMessage) &&
    (value.nextCursor === null || typeof value.nextCursor === "string")
  );
}

async function readResponse(response: Response): Promise<ApiEnvelope | null> {
  const payload = await response.json().catch(() => null) as unknown;
  return isApiEnvelope(payload) ? payload : null;
}

function createResponseError(
  response: Response,
  payload: ApiEnvelope | null,
): AiChatRequestError {
  return new AiChatRequestError(
    payload?.message || "Unable to complete the AI request.",
    response.status,
    payload?.code,
  );
}

async function refreshSession(signal?: AbortSignal): Promise<boolean> {
  try {
    const response = await fetch("/api/auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
    });
    const result = (await response.json()) as RefreshResponse;

    return response.ok &&
      typeof result.statusCode === "number" &&
      isSuccessfulStatus(result.statusCode);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }

    return false;
  }
}

async function requestWithSessionRefresh(
  url: string,
  init: RequestInit,
  signal?: AbortSignal,
): Promise<ApiEnvelope> {
  const send = () => fetch(url, { ...init, signal });
  let response = await send();
  let payload = await readResponse(response);

  if (
    response.status === 401 &&
    payload?.code === "AUTH_REQUIRED" &&
    await refreshSession(signal)
  ) {
    response = await send();
    payload = await readResponse(response);
  }

  if (!response.ok || !payload || !isSuccessfulStatus(payload.statusCode)) {
    throw createResponseError(response, payload);
  }

  return payload;
}

export async function sendPersistentTradeProAiMessage({
  message,
  conversationId,
  mode = "standard",
  signal,
}: PersistentTradeProAiRequest): Promise<PersistentTradeProAiResult> {
  const payload = await requestWithSessionRefresh(
    "/api/ai/chat/persistent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(mode === "support" ? { "x-ai-agent": "support" } : {}),
      },
      body: JSON.stringify({
        message,
        ...(conversationId ? { conversationId } : {}),
      }),
    },
    signal,
  );

  if (!isPersistentResult(payload.data)) {
    throw new AiChatRequestError(
      "The AI service returned an invalid response.",
      502,
      "INVALID_AI_RESPONSE",
    );
  }

  return normalizePersistentResult(payload.data);
}

type ServerSentEvent = {
  event: string;
  data: string;
};

function parseServerSentEvent(frame: string): ServerSentEvent | null {
  let event = "message";
  const data: string[] = [];

  for (const line of frame.split(/\r?\n/)) {
    if (!line || line.startsWith(":")) continue;

    const separatorIndex = line.indexOf(":");
    const field = separatorIndex < 0 ? line : line.slice(0, separatorIndex);
    const value = separatorIndex < 0
      ? ""
      : line.slice(separatorIndex + 1).replace(/^ /, "");

    if (field === "event") event = value || "message";
    if (field === "data") data.push(value);
  }

  return data.length ? { event, data: data.join("\n") } : null;
}

function parseEventData(data: string): unknown {
  try {
    return JSON.parse(data) as unknown;
  } catch {
    return data;
  }
}

function getNestedEventValue(payload: unknown, keys: string[]): unknown {
  if (!isRecord(payload)) return undefined;

  for (const key of keys) {
    if (key in payload) return payload[key];
  }

  return isRecord(payload.data)
    ? getNestedEventValue(payload.data, keys)
    : undefined;
}

function getEventString(payload: unknown, keys: string[]): string | undefined {
  if (typeof payload === "string") return payload;
  const value = getNestedEventValue(payload, keys);
  return typeof value === "string" ? value : undefined;
}

function getStreamResult(
  payload: unknown,
  streamedConversationId: string | undefined,
  streamedReply: string,
): PersistentTradeProAiResult | null {
  const candidate = isRecord(payload) && isRecord(payload.data)
    ? payload.data
    : payload;
  if (!isRecord(candidate)) return null;

  if (
    candidate.executionMode === "SUPPORT_AGENT" &&
    !(
      typeof candidate.conversationId === "string" &&
      Boolean(candidate.conversationId.trim()) &&
      typeof candidate.reply === "string" &&
      Boolean(candidate.reply.trim())
    )
  ) {
    return null;
  }

  const result = {
    ...candidate,
    conversationId:
      typeof candidate.conversationId === "string"
        ? candidate.conversationId
        : streamedConversationId,
    reply:
      typeof candidate.reply === "string" && candidate.reply.trim()
        ? candidate.reply
        : streamedReply,
  };

  return isPersistentResult(result) ? normalizePersistentResult(result) : null;
}

function createStreamEventError(payload: unknown): AiChatRequestError {
  const message = getEventString(payload, ["message", "error"]);
  const status = getNestedEventValue(payload, ["status", "statusCode"]);
  const code = getNestedEventValue(payload, ["code"]);

  return new AiChatRequestError(
    message?.trim() || "The AI response stream was interrupted.",
    typeof status === "number" ? status : 502,
    typeof code === "string" ? code : "AI_STREAM_ERROR",
  );
}

async function requestPersistentStream(
  request: PersistentTradeProAiRequest,
): Promise<Response> {
  const send = () => fetch("/api/ai/chat/persistent", {
    method: "POST",
    headers: {
      Accept: "text/event-stream",
      "Content-Type": "application/json",
      ...(request.mode === "support" ? { "x-ai-agent": "support" } : {}),
    },
    body: JSON.stringify({
      message: request.message,
      ...(request.conversationId
        ? { conversationId: request.conversationId }
        : {}),
    }),
    signal: request.signal,
  });

  let response = await send();
  if (response.status === 401) {
    const payload = await readResponse(response);
    if (
      payload?.code === "AUTH_REQUIRED" &&
      await refreshSession(request.signal)
    ) {
      response = await send();
    } else {
      throw createResponseError(response, payload);
    }
  }

  if (!response.ok) {
    throw createResponseError(response, await readResponse(response));
  }

  return response;
}

export async function streamPersistentTradeProAiMessage({
  message,
  conversationId,
  mode = "standard",
  signal,
  onChunk,
  onConversation,
  onStatus,
}: StreamPersistentTradeProAiRequest): Promise<PersistentTradeProAiResult> {
  const response = await requestPersistentStream({
    message,
    conversationId,
    mode,
    signal,
  });
  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";

  if (!contentType.includes("text/event-stream")) {
    const payload = await readResponse(response);
    if (!payload || !isSuccessfulStatus(payload.statusCode) ||
        !isPersistentResult(payload.data)) {
      throw createResponseError(response, payload);
    }
    return normalizePersistentResult(payload.data);
  }

  if (!response.body) {
    throw new AiChatRequestError(
      "The AI service returned an empty response stream.",
      502,
      "INVALID_AI_STREAM",
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let streamedConversationId = conversationId;
  let streamedReply = "";
  let completedResult: PersistentTradeProAiResult | null = null;

  const handleFrame = (frame: string) => {
    const parsedEvent = parseServerSentEvent(frame);
    if (!parsedEvent) return;
    const payload = parseEventData(parsedEvent.data);

    if (parsedEvent.event === "conversation") {
      const nextConversationId = getEventString(payload, ["conversationId", "id"]);
      if (nextConversationId?.trim()) {
        streamedConversationId = nextConversationId.trim();
        onConversation?.(streamedConversationId);
      }
      return;
    }

    if (parsedEvent.event === "status") {
      const status = getEventString(payload, ["status", "stage", "message"]);
      if (status?.trim()) onStatus?.(status.trim());
      return;
    }

    if (parsedEvent.event === "chunk") {
      const chunk = getEventString(payload, ["chunk", "text", "content"]);
      if (chunk) {
        streamedReply += chunk;
        onChunk?.(chunk);
      }
      return;
    }

    if (parsedEvent.event === "error") throw createStreamEventError(payload);

    if (parsedEvent.event === "done") {
      completedResult = getStreamResult(
        payload,
        streamedConversationId,
        streamedReply,
      );
      if (!completedResult) {
        throw new AiChatRequestError(
          "The AI service returned incomplete final metadata.",
          502,
          "INVALID_AI_STREAM",
        );
      }
    }
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });

      let boundary = buffer.match(/\r?\n\r?\n/);
      while (boundary?.index !== undefined) {
        const frame = buffer.slice(0, boundary.index);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        handleFrame(frame);
        boundary = buffer.match(/\r?\n\r?\n/);
      }

      if (done) break;
    }

    if (buffer.trim()) handleFrame(buffer);
  } finally {
    reader.releaseLock();
  }

  if (!completedResult) {
    throw new AiChatRequestError(
      "The AI response stream ended before completion.",
      502,
      "AI_STREAM_INTERRUPTED",
    );
  }

  return completedResult;
}

export async function getTradeProAiConversations(
  signal?: AbortSignal,
): Promise<TradeProAiConversationSummary[]> {
  const payload = await requestWithSessionRefresh(
    "/api/ai/conversations",
    { method: "GET" },
    signal,
  );

  if (
    !isRecord(payload.data) ||
    !Array.isArray(payload.data.items) ||
    !payload.data.items.every(isConversationSummary)
  ) {
    throw new AiChatRequestError(
      "The conversation service returned an invalid response.",
      502,
      "INVALID_AI_RESPONSE",
    );
  }

  return payload.data.items;
}

export async function getTradeProAiConversationMessages(
  conversationId: string,
  signal?: AbortSignal,
): Promise<TradeProAiConversationHistory> {
  const payload = await requestWithSessionRefresh(
    `/api/ai/conversations/${encodeURIComponent(conversationId)}/messages`,
    { method: "GET" },
    signal,
  );

  if (!isConversationHistory(payload.data)) {
    throw new AiChatRequestError(
      "The conversation service returned an invalid response.",
      502,
      "INVALID_AI_RESPONSE",
    );
  }

  return {
    ...payload.data,
    messages: payload.data.messages.map(normalizeHistoryMessage),
  };
}
