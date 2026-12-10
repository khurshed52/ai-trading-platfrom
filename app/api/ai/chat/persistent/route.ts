import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { ACCESS_TOKEN_COOKIE } from "@/lib/auth-cookies";

const BACKEND_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

type PersistentChatRequest = {
  message?: unknown;
  conversationId?: unknown;
};

type BackendChatResponse = {
  statusCode?: unknown;
  message?: unknown;
  data?: unknown;
};

function getBackendEndpoint(): string | null {
  if (!BACKEND_BASE_URL) return null;

  const normalizedBaseUrl = BACKEND_BASE_URL.endsWith("/")
    ? BACKEND_BASE_URL
    : `${BACKEND_BASE_URL}/`;

  return new URL("ai/chat/persistent", normalizedBaseUrl).toString();
}

function parseBackendResponse(value: string): BackendChatResponse | null {
  try {
    const parsed = JSON.parse(value) as unknown;
    return parsed && typeof parsed === "object"
      ? (parsed as BackendChatResponse)
      : null;
  } catch {
    return null;
  }
}

function getResponseMessage(
  response: BackendChatResponse | null,
  fallback: string,
): string {
  return typeof response?.message === "string" && response.message.trim()
    ? response.message
    : fallback;
}

export async function POST(request: Request) {
  const endpoint = getBackendEndpoint();

  if (!endpoint) {
    return NextResponse.json(
      {
        statusCode: 503,
        code: "AI_SERVICE_UNAVAILABLE",
        message: "The AI assistant is temporarily unavailable.",
        data: null,
      },
      { status: 503 },
    );
  }

  const requestedAgent = request.headers.get("x-ai-agent")?.trim().toLowerCase();
  const useSupportAgent = requestedAgent === "support";
  const supportAgentAllowed =
    process.env.NODE_ENV === "development" ||
    (process.env.NODE_ENV === "production" &&
      process.env.ENABLE_SUPPORT_AGENT_INTERNAL === "true");

  if (useSupportAgent && !supportAgentAllowed) {
    return NextResponse.json(
      {
        statusCode: 403,
        code: "SUPPORT_AGENT_UNAVAILABLE",
        message: "The AI Support Agent is not enabled for this environment.",
        data: null,
      },
      { status: 403 },
    );
  }

  let body: PersistentChatRequest;

  try {
    body = (await request.json()) as PersistentChatRequest;
  } catch {
    return NextResponse.json(
      {
        statusCode: 400,
        code: "INVALID_REQUEST",
        message: "A valid chat request is required.",
        data: null,
      },
      { status: 400 },
    );
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  const conversationId =
    typeof body.conversationId === "string" && body.conversationId.trim()
      ? body.conversationId.trim()
      : undefined;

  if (!message) {
    return NextResponse.json(
      {
        statusCode: 400,
        code: "INVALID_REQUEST",
        message: "Message is required.",
        data: null,
      },
      { status: 400 },
    );
  }

  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;

  if (!accessToken) {
    return NextResponse.json(
      {
        statusCode: 401,
        code: "AUTH_REQUIRED",
        message: "Please log in to use TradePro AI.",
        data: null,
      },
      { status: 401 },
    );
  }

  try {
    const wantsEventStream = request.headers
      .get("accept")
      ?.toLowerCase()
      .includes("text/event-stream");
    const backendResponse = await fetch(endpoint, {
      method: "POST",
      cache: "no-store",
      signal: request.signal,
      headers: {
        Accept: wantsEventStream ? "text/event-stream" : "application/json",
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        ...(useSupportAgent ? { "x-ai-agent": "support" } : {}),
      },
      body: JSON.stringify({
        message,
        ...(conversationId ? { conversationId } : {}),
      }),
    });

    const backendContentType =
      backendResponse.headers.get("content-type")?.toLowerCase() ?? "";
    if (
      backendResponse.ok &&
      wantsEventStream &&
      backendResponse.body &&
      backendContentType.includes("text/event-stream")
    ) {
      return new Response(backendResponse.body, {
        status: backendResponse.status,
        headers: {
          "Cache-Control": "no-cache, no-transform",
          "Content-Type": "text/event-stream; charset=utf-8",
          "X-Accel-Buffering": "no",
        },
      });
    }

    const responseBody = parseBackendResponse(await backendResponse.text());

    if (!backendResponse.ok) {
      const authenticationFailure =
        backendResponse.status === 401 || backendResponse.status === 403;

      return NextResponse.json(
        {
          statusCode:
            typeof responseBody?.statusCode === "number"
              ? responseBody.statusCode
              : backendResponse.status,
          ...(authenticationFailure ? { code: "AUTH_REQUIRED" } : {}),
          message: getResponseMessage(
            responseBody,
            authenticationFailure
              ? "Your session has expired. Please log in again."
              : "Unable to process your AI request right now.",
          ),
          data: null,
        },
        { status: backendResponse.status },
      );
    }

    if (!responseBody) {
      return NextResponse.json(
        {
          statusCode: 502,
          code: "INVALID_AI_RESPONSE",
          message: "The AI service returned an invalid response.",
          data: null,
        },
        { status: 502 },
      );
    }

    return NextResponse.json(responseBody, { status: backendResponse.status });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return new Response(null, { status: 499 });
    }

    return NextResponse.json(
      {
        statusCode: 503,
        code: "AI_SERVICE_UNAVAILABLE",
        message: "The AI assistant is temporarily unavailable.",
        data: null,
      },
      { status: 503 },
    );
  }
}
