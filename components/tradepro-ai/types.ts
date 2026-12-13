import type {
  AiAnswerSource,
  AiMarketQuote,
  AiNewsSource,
  TradeProAiExecutionMode,
  TradeProAiIntentCategory,
  TradeProAiMode,
} from "@/services/tradepro-ai.service";
import type { TransactionFilters } from "@/types/transactions";

export type TradeProAiRole = "user" | "assistant";

export type TradeProAiAnswerSource = {
  type: string;
  label: string;
  updatedAt?: string;
};

export type FundTransactionsCardRequest = {
  limit: number;
  filters: TransactionFilters;
};

export type TradeProAiMessage = {
  id: string;
  role: TradeProAiRole;
  content: string;
  createdAt: string;
  streamStatus?: string;
  executionMode?: TradeProAiExecutionMode;
  intentCategory?: TradeProAiIntentCategory;
  source?: TradeProAiAnswerSource;
  sources?: AiNewsSource[];
  answerSources?: AiAnswerSource[];
  toolsCalled?: string[];
  marketQuote?: AiMarketQuote | null;
  showTradingAccountsCard?: boolean;
  showTradingAccountBalancesCard?: boolean;
  balanceCardFromHistoryReply?: boolean;
  showFundTransactionsCard?: boolean;
  fundTransactionsRequest?: FundTransactionsCardRequest;
  fundTransactionsFromHistory?: boolean;
  failedPrompt?: string;
};

export type TradeProAiConversation = {
  /** Backend ID, except while a newly submitted conversation is optimistic. */
  id: string;
  backendConversationId?: string;
  mode?: TradeProAiMode;
  title: string;
  createdAt?: string;
  updatedAt: string;
  lastMessagePreview?: string;
  messages: TradeProAiMessage[];
  messagesLoaded?: boolean;
};
