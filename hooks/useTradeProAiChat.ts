"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import type {
  TradeProAiConversation,
  TradeProAiMessage,
} from "@/components/tradepro-ai/types";
import { deriveFundTransactionsCardRequest } from "@/components/tradepro-ai/fund-transactions-request";
import { useUserDetail } from "@/hooks/useUser";
import { AUTH_LOGOUT_EVENT } from "@/lib/auth-events";
import {
  AiChatRequestError,
  getTradeProAiConversationMessages,
  getTradeProAiConversations,
  streamPersistentTradeProAiMessage,
  type TradeProAiExecutionMode,
  type TradeProAiMode,
  type TradeProAiConversationSummary,
} from "@/services/tradepro-ai.service";

const LEGACY_CHAT_SESSION_STORAGE_KEY = "tradepro-ai-chat-session-v1";
const LEGACY_CHAT_STORAGE_KEY_PREFIX = "tradepro-ai-chat-history-v2";

function createMessage(
  role: TradeProAiMessage["role"],
  content: string,
): TradeProAiMessage {
  return {
    id: crypto.randomUUID(),
    role,
    content,
    createdAt: new Date().toISOString(),
  };
}

function mergeConversationSummaries(
  summaries: TradeProAiConversationSummary[],
  current: TradeProAiConversation[],
  preservedConversationId?: string,
): TradeProAiConversation[] {
  const merged: TradeProAiConversation[] = summaries.map((summary) => {
    const existing = current.find(
      ({ id, backendConversationId }) =>
        id === summary.id || backendConversationId === summary.id,
    );

    return {
      id: summary.id,
      backendConversationId: summary.id,
      mode: existing?.mode,
      title: summary.title,
      createdAt: summary.createdAt,
      updatedAt: summary.updatedAt,
      lastMessagePreview: summary.lastMessagePreview,
      messages: existing?.messages ?? [],
      messagesLoaded: existing?.messagesLoaded ?? false,
    };
  });

  if (
    preservedConversationId &&
    !merged.some(({ id }) => id === preservedConversationId)
  ) {
    const preserved = current.find(({ id }) => id === preservedConversationId);
    if (preserved) merged.unshift(preserved);
  }

  return merged;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim()
    ? error.message
    : fallback;
}

function getModeFromExecutionMode(
  executionMode: TradeProAiExecutionMode | undefined,
): TradeProAiMode | undefined {
  if (executionMode === "SUPPORT_AGENT") return "support";
  if (executionMode === "STANDARD_CHAT") return "standard";
  return undefined;
}

export function useTradeProAiChat() {
  const userQuery = useUserDetail();
  const userId = userQuery.data?.data.id;
  const [conversations, setConversations] = useState<TradeProAiConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string>();
  const [chatMode, setChatMode] = useState<TradeProAiMode>("standard");
  const [isStreaming, setIsStreaming] = useState(false);
  const [isConversationListLoading, setIsConversationListLoading] = useState(false);
  const [conversationListError, setConversationListError] = useState<string>();
  const [loadingConversationId, setLoadingConversationId] = useState<string>();
  const [conversationHistoryError, setConversationHistoryError] = useState<string>();
  const conversationsRef = useRef(conversations);
  const activeConversationIdRef = useRef(activeConversationId);
  const activeUserIdRef = useRef(userId);
  const abortControllerRef = useRef<AbortController | null>(null);
  const listAbortControllerRef = useRef<AbortController | null>(null);
  const historyAbortControllerRef = useRef<AbortController | null>(null);

  conversationsRef.current = conversations;
  activeConversationIdRef.current = activeConversationId;

  const activeConversation = useMemo(
    () => conversations.find(({ id }) => id === activeConversationId),
    [activeConversationId, conversations],
  );

  useEffect(() => {
    activeUserIdRef.current = userId;
    abortControllerRef.current?.abort();
    listAbortControllerRef.current?.abort();
    historyAbortControllerRef.current?.abort();
    abortControllerRef.current = null;
    listAbortControllerRef.current = null;
    historyAbortControllerRef.current = null;

    const controller = userId ? new AbortController() : undefined;
    if (controller) listAbortControllerRef.current = controller;

    queueMicrotask(() => {
      if (activeUserIdRef.current !== userId) return;

      setConversations([]);
      setActiveConversationId(undefined);
      setChatMode("standard");
      activeConversationIdRef.current = undefined;
      setIsStreaming(false);
      setIsConversationListLoading(false);
      setConversationListError(undefined);
      setLoadingConversationId(undefined);
      setConversationHistoryError(undefined);

      if (!userId || !controller) return;

      window.localStorage.removeItem(
        `${LEGACY_CHAT_STORAGE_KEY_PREFIX}:${userId}`,
      );
      window.sessionStorage.removeItem(LEGACY_CHAT_SESSION_STORAGE_KEY);
      void loadConversationList(controller);
    });

    return () => controller?.abort();
  }, [userId]);

  useEffect(() => {
    const clearChatState = () => {
      abortControllerRef.current?.abort();
      listAbortControllerRef.current?.abort();
      historyAbortControllerRef.current?.abort();
      abortControllerRef.current = null;
      listAbortControllerRef.current = null;
      historyAbortControllerRef.current = null;
      activeUserIdRef.current = undefined;
      setConversations([]);
      setActiveConversationId(undefined);
      setChatMode("standard");
      activeConversationIdRef.current = undefined;
      setIsStreaming(false);
      setIsConversationListLoading(false);
      setConversationListError(undefined);
      setLoadingConversationId(undefined);
      setConversationHistoryError(undefined);
    };

    window.addEventListener(AUTH_LOGOUT_EVENT, clearChatState);
    return () => {
      window.removeEventListener(AUTH_LOGOUT_EVENT, clearChatState);
      abortControllerRef.current?.abort();
      listAbortControllerRef.current?.abort();
      historyAbortControllerRef.current?.abort();
    };
  }, []);

  async function loadConversationList(controller?: AbortController) {
    const requestUserId = activeUserIdRef.current;
    if (!requestUserId) return;

    const requestController = controller ?? new AbortController();
    if (!controller) {
      listAbortControllerRef.current?.abort();
      listAbortControllerRef.current = requestController;
    }

    setIsConversationListLoading(true);
    setConversationListError(undefined);

    try {
      const summaries = await getTradeProAiConversations(
        requestController.signal,
      );
      if (
        requestController.signal.aborted ||
        activeUserIdRef.current !== requestUserId
      ) {
        return;
      }

      setConversations((current) =>
        mergeConversationSummaries(
          summaries,
          current,
          activeConversationIdRef.current,
        ),
      );
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      if (activeUserIdRef.current !== requestUserId) return;
      setConversationListError(
        getErrorMessage(error, "Unable to load conversations."),
      );
    } finally {
      if (listAbortControllerRef.current === requestController) {
        setIsConversationListLoading(false);
        listAbortControllerRef.current = null;
      }
    }
  }

  function newConversation() {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    historyAbortControllerRef.current?.abort();
    activeConversationIdRef.current = undefined;
    setActiveConversationId(undefined);
    setLoadingConversationId(undefined);
    setConversationHistoryError(undefined);
    setIsStreaming(false);
  }

  function selectConversation(conversationId: string) {
    const requestUserId = activeUserIdRef.current;
    if (!requestUserId) return;

    const selected = conversationsRef.current.find(
      ({ id }) => id === conversationId,
    );
    activeConversationIdRef.current = conversationId;
    setActiveConversationId(conversationId);
    setChatMode(selected?.mode ?? "standard");
    setConversationHistoryError(undefined);
    if (!selected || selected.messagesLoaded) return;

    const backendConversationId = selected.backendConversationId ?? selected.id;
    historyAbortControllerRef.current?.abort();
    const controller = new AbortController();
    historyAbortControllerRef.current = controller;
    setLoadingConversationId(conversationId);

    void getTradeProAiConversationMessages(
      backendConversationId,
      controller.signal,
    )
      .then((history) => {
        if (
          controller.signal.aborted ||
          activeUserIdRef.current !== requestUserId ||
          activeConversationIdRef.current !== conversationId ||
          history.conversation.id !== backendConversationId
        ) {
          return;
        }

        const uniqueMessages = new Map<string, TradeProAiMessage>();
        let precedingUserPrompt = "";
        history.messages.forEach((message) => {
          if (message.role === "USER") precedingUserPrompt = message.content;
          const showFundTransactionsCard =
            message.role === "ASSISTANT" &&
            message.showFundTransactionsCard === true;
          uniqueMessages.set(message.id, {
            id: message.id,
            role: message.role === "USER" ? "user" : "assistant",
            content: message.content,
            createdAt: message.createdAt,
            executionMode: message.executionMode,
            intentCategory: message.intentCategory,
            sources: message.sources,
            answerSources: message.answerSources,
            toolsCalled: message.toolsCalled,
            marketQuote: message.marketQuote,
            showTradingAccountsCard: message.showTradingAccountsCard,
            showTradingAccountBalancesCard:
              message.showTradingAccountBalancesCard,
            balanceCardFromHistoryReply:
              message.balanceCardFromHistoryReply,
            showFundTransactionsCard,
            fundTransactionsRequest: showFundTransactionsCard
              ? deriveFundTransactionsCardRequest(precedingUserPrompt)
              : undefined,
            fundTransactionsFromHistory: showFundTransactionsCard,
          });
        });
        const messages = [...uniqueMessages.values()].sort(
          (left, right) =>
            new Date(left.createdAt).getTime() -
            new Date(right.createdAt).getTime(),
        );
        const loadedMode =
          messages
            .map(({ executionMode }) =>
              getModeFromExecutionMode(executionMode),
            )
            .find((mode) => mode === "support") ??
          selected.mode ??
          "standard";

        setConversations((current) =>
          current.map((conversation) =>
            conversation.id === conversationId
              ? {
                  ...conversation,
                  id: history.conversation.id,
                  backendConversationId: history.conversation.id,
                  mode: loadedMode,
                  title: history.conversation.title,
                  createdAt: history.conversation.createdAt,
                  updatedAt: history.conversation.updatedAt,
                  messages,
                  messagesLoaded: true,
                }
              : conversation,
          ),
        );
        if (activeConversationIdRef.current === conversationId) {
          setChatMode(loadedMode);
        }
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        if (activeUserIdRef.current !== requestUserId) return;
        if (activeConversationIdRef.current === conversationId) {
          setConversationHistoryError(
            getErrorMessage(error, "Unable to load this conversation."),
          );
        }
      })
      .finally(() => {
        if (historyAbortControllerRef.current === controller) {
          setLoadingConversationId(undefined);
          historyAbortControllerRef.current = null;
        }
      });
  }

  async function sendMessage(rawPrompt: string) {
    const prompt = rawPrompt.trim();
    if (
      !prompt ||
      !activeUserIdRef.current ||
      isStreaming ||
      abortControllerRef.current !== null ||
      loadingConversationId
    ) {
      return;
    }

    const currentConversation = activeConversation;
    const requestMode = currentConversation?.mode ?? chatMode;
    const localConversationId = currentConversation?.id ?? crypto.randomUUID();
    const userMessage = createMessage("user", prompt);
    const assistantMessage = createMessage("assistant", "");
    const updatedAt = new Date().toISOString();

    if (!currentConversation) {
      activeConversationIdRef.current = localConversationId;
      setActiveConversationId(localConversationId);
      setConversations((current) => [
        {
          id: localConversationId,
          mode: requestMode,
          title: prompt.slice(0, 58),
          createdAt: updatedAt,
          updatedAt,
          lastMessagePreview: prompt,
          messages: [userMessage, assistantMessage],
          messagesLoaded: true,
        },
        ...current,
      ]);
    } else {
      updateConversation(localConversationId, (conversation) => ({
        ...conversation,
        updatedAt,
        lastMessagePreview: prompt,
        messages: [...conversation.messages, userMessage, assistantMessage],
      }));
    }

    await submitMessage({
      localConversationId,
      backendConversationId: currentConversation?.backendConversationId,
      assistantMessageId: assistantMessage.id,
      prompt,
      mode: requestMode,
    });
  }

  async function retryMessage(assistantMessageId: string) {
    if (
      !activeConversation ||
      isStreaming ||
      abortControllerRef.current !== null
    ) {
      return;
    }

    const failedMessage = activeConversation.messages.find(
      ({ id }) => id === assistantMessageId,
    );
    const prompt = failedMessage?.failedPrompt?.trim();
    if (!prompt) return;

    updateConversation(activeConversation.id, (conversation) => ({
      ...conversation,
      messages: conversation.messages.map((message) =>
        message.id === assistantMessageId
          ? {
              ...message,
              content: "",
              streamStatus: undefined,
              executionMode: undefined,
              intentCategory: undefined,
              sources: undefined,
              answerSources: undefined,
              toolsCalled: undefined,
              marketQuote: undefined,
              showTradingAccountsCard: undefined,
              showTradingAccountBalancesCard: undefined,
              balanceCardFromHistoryReply: undefined,
              showFundTransactionsCard: undefined,
              fundTransactionsRequest: undefined,
              fundTransactionsFromHistory: undefined,
              failedPrompt: undefined,
            }
          : message,
      ),
    }));

    await submitMessage({
      localConversationId: activeConversation.id,
      backendConversationId: activeConversation.backendConversationId,
      assistantMessageId,
      prompt,
      mode: activeConversation.mode ?? chatMode,
    });
  }

  async function submitMessage({
    localConversationId,
    backendConversationId,
    assistantMessageId,
    prompt,
    mode,
  }: {
    localConversationId: string;
    backendConversationId?: string;
    assistantMessageId: string;
    prompt: string;
    mode: TradeProAiMode;
  }) {
    const requestUserId = activeUserIdRef.current;
    if (!requestUserId) return;

    setIsStreaming(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const result = await streamPersistentTradeProAiMessage({
        message: prompt,
        conversationId: backendConversationId,
        mode,
        signal: controller.signal,
        onStatus: (status) => {
          if (controller.signal.aborted) return;
          updateConversation(localConversationId, (conversation) => ({
            ...conversation,
            messages: conversation.messages.map((message) =>
              message.id === assistantMessageId && !message.content
                ? { ...message, streamStatus: status }
                : message,
            ),
          }));
        },
        onChunk: (chunk) => {
          if (controller.signal.aborted) return;
          updateConversation(localConversationId, (conversation) => ({
            ...conversation,
            messages: conversation.messages.map((message) =>
              message.id === assistantMessageId
                ? {
                    ...message,
                    content: `${message.content}${chunk}`,
                    streamStatus: undefined,
                  }
                : message,
            ),
          }));
        },
      });
      if (activeUserIdRef.current !== requestUserId) return;
      const updatedAt = new Date().toISOString();
      const confirmedMode =
        getModeFromExecutionMode(result.executionMode) ?? mode;

      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === localConversationId
            ? {
                ...conversation,
                id: result.conversationId,
                backendConversationId: result.conversationId,
                mode: confirmedMode,
                updatedAt,
                lastMessagePreview: result.reply,
                messages: conversation.messages.map((message) =>
                  message.id === assistantMessageId
                    ? {
                        ...message,
                        content: result.reply,
                        streamStatus: undefined,
                        executionMode: result.executionMode,
                        intentCategory: result.intentCategory,
                        sources: result.sources,
                        answerSources: result.answerSources,
                        toolsCalled: result.toolsCalled,
                        marketQuote: result.marketQuote,
                        showTradingAccountsCard:
                          result.showTradingAccountsCard,
                        showTradingAccountBalancesCard:
                          result.showTradingAccountBalancesCard,
                        balanceCardFromHistoryReply:
                          result.balanceCardFromHistoryReply,
                        showFundTransactionsCard:
                          result.showFundTransactionsCard,
                        fundTransactionsRequest:
                          result.showFundTransactionsCard === true
                            ? deriveFundTransactionsCardRequest(prompt)
                            : undefined,
                        fundTransactionsFromHistory: false,
                        failedPrompt: undefined,
                      }
                    : message,
                ),
                messagesLoaded: true,
              }
            : conversation,
        ),
      );

      if (activeConversationIdRef.current === localConversationId) {
        activeConversationIdRef.current = result.conversationId;
        setActiveConversationId(result.conversationId);
      }

      await loadConversationList();
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        updateConversation(localConversationId, (conversation) => ({
          ...conversation,
          messages: conversation.messages.flatMap((message) => {
            if (message.id !== assistantMessageId) return [message];
            return message.content.trim()
              ? [{ ...message, streamStatus: undefined }]
              : [];
          }),
        }));
        return;
      }
      if (activeUserIdRef.current !== requestUserId) return;

      const temporaryAiFailure =
        error instanceof AiChatRequestError &&
        error.code === "AI_SERVICE_UNAVAILABLE";
      const errorMessage = getErrorMessage(
        error,
        "Unable to contact the assistant.",
      );

      updateConversation(localConversationId, (conversation) => ({
        ...conversation,
        messages: conversation.messages.map((message) =>
          message.id === assistantMessageId
            ? {
                ...message,
                content: message.content.trim()
                  ? `${message.content}\n\n_Response interrupted: ${errorMessage}_`
                  : temporaryAiFailure
                    ? errorMessage
                    : `Sorry, I could not respond: ${errorMessage}`,
                streamStatus: undefined,
                failedPrompt: prompt,
              }
            : message,
        ),
      }));
    } finally {
      if (abortControllerRef.current === controller) {
        setIsStreaming(false);
        abortControllerRef.current = null;
      }
    }
  }

  function updateConversation(
    conversationId: string,
    updater: (conversation: TradeProAiConversation) => TradeProAiConversation,
  ) {
    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === conversationId ? updater(conversation) : conversation,
      ),
    );
  }

  return {
    activeConversation,
    activeConversationId,
    conversationHistoryError,
    conversationListError,
    conversations,
    isConversationListLoading,
    chatMode,
    isConversationLoading:
      Boolean(activeConversationId) && loadingConversationId === activeConversationId,
    isStreaming,
    cancelStreaming: () => abortControllerRef.current?.abort(),
    changeMode: (nextMode: TradeProAiMode) => {
      if (nextMode === chatMode) return;
      abortControllerRef.current?.abort();
      newConversation();
      setChatMode(nextMode);
    },
    newConversation,
    reloadConversation: () => {
      if (activeConversationId) selectConversation(activeConversationId);
    },
    reloadConversationList: () => loadConversationList(),
    retryMessage,
    selectConversation,
    sendMessage,
  };
}
