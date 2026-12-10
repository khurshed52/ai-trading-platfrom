import { NextResponse } from "next/server";

import { proxyAuthenticatedAiGet } from "@/app/api/ai/_proxy";

type RouteContext = {
  params: Promise<{ conversationId: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  const { conversationId } = await context.params;
  const normalizedConversationId = conversationId.trim();

  if (!normalizedConversationId) {
    return NextResponse.json(
      {
        statusCode: 400,
        code: "INVALID_REQUEST",
        message: "Conversation ID is required.",
        data: null,
      },
      { status: 400 },
    );
  }

  return proxyAuthenticatedAiGet(
    request,
    `ai/conversations/${encodeURIComponent(normalizedConversationId)}/messages`,
  );
}
