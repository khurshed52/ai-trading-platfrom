import { TradeProAiPage } from "@/components/tradepro-ai/tradepro-ai-page";

export default function TradeProAiRoute() {
  const supportAgentEnabled =
    process.env.NODE_ENV === "development" ||
    (process.env.NODE_ENV === "production" &&
      process.env.ENABLE_SUPPORT_AGENT_INTERNAL === "true");

  return <TradeProAiPage supportAgentEnabled={supportAgentEnabled} />;
}
