"use client";

import { useMemo, useState } from "react";
import { Drawer } from "antd";

import { AiContextPanel } from "./ai-context-panel";
import { AiHero } from "./ai-hero";
import { ChatWorkspace } from "./chat-workspace";
import { ConversationPanel } from "./conversation-panel";
import { useTradeProAiChat } from "@/hooks/useTradeProAiChat";
import { useAllTradingAccounts } from "@/hooks/useAccounts";
import { mapTradingAccountsToCardAccounts } from "./trading-accounts-card";
import { mapTradingAccountsToBalanceCardAccounts } from "./trading-account-balances-card";

export function TradeProAiPage({
  supportAgentEnabled,
}: {
  supportAgentEnabled: boolean;
}) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const chat = useTradeProAiChat();
  const accountsQuery = useAllTradingAccounts();
  const currentTradingAccounts = useMemo(() => {
    if (!accountsQuery.isSuccess) return undefined;
    return mapTradingAccountsToCardAccounts(accountsQuery.data.data);
  }, [accountsQuery.data, accountsQuery.isSuccess]);
  const currentTradingAccountBalances = useMemo(() => {
    if (!accountsQuery.isSuccess) return undefined;
    return mapTradingAccountsToBalanceCardAccounts(accountsQuery.data.data);
  }, [accountsQuery.data, accountsQuery.isSuccess]);

  function selectConversation(conversationId: string) {
    chat.selectConversation(conversationId);
    setHistoryOpen(false);
  }

  const conversations = (
    <ConversationPanel
      conversations={chat.conversations}
      activeConversationId={chat.activeConversationId}
      error={chat.conversationListError}
      isLoading={chat.isConversationListLoading}
      onNewChat={() => {
        chat.newConversation();
        setHistoryOpen(false);
      }}
      onReload={() => void chat.reloadConversationList()}
      onSelect={selectConversation}
    />
  );

  return (
    <div className="grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(320px,3fr)]">
      <div className="min-w-0 space-y-4">
        <AiHero />

        <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(270px,36fr)_minmax(0,64fr)]">
          <div className="hidden h-[680px] min-h-[520px] min-w-0 md:block">
            {conversations}
          </div>
          <div className="min-w-0">
            <ChatWorkspace
              chatMode={chat.chatMode}
              conversation={chat.activeConversation}
              conversationError={chat.conversationHistoryError}
              currentTradingAccounts={currentTradingAccounts}
              currentTradingAccountBalances={currentTradingAccountBalances}
              isConversationLoading={chat.isConversationLoading}
              isStreaming={chat.isStreaming}
              onCancel={chat.cancelStreaming}
              onModeChange={chat.changeMode}
              onOpenHistory={() => setHistoryOpen(true)}
              onReloadConversation={chat.reloadConversation}
              onRetry={chat.retryMessage}
              onSend={chat.sendMessage}
              supportAgentEnabled={supportAgentEnabled}
            />
          </div>
        </div>
      </div>

      <div className="min-w-0">
        <AiContextPanel onAsk={(prompt) => void chat.sendMessage(prompt)} />
      </div>

      <Drawer
        title="Conversations"
        placement="left"
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        width={320}
        className="md:!hidden"
        styles={{ body: { padding: 12, background: "#f4f7fb" } }}
      >
        {conversations}
      </Drawer>
    </div>
  );
}
