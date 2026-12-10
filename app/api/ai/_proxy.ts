import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { ACCESS_TOKEN_COOKIE } from "@/lib/auth-cookies";

const BACKEND_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

type BackendResponse = {
  statusCode?: unknown;
  message?: unknown;
  data?: unknown;
};

function getBackendEndpoint(path: string): string | null {
  if (!BACKEND_BASE_URL) return null;

  const baseUrl = BACKEND_BASE_URL.endsWith("/")
    ? BACKEND_BASE_URL
    : `${BACKEND_BASE_URL}/`;

  return new URL(path, baseUrl).toString();
}

function parseBackendResponse(value: string): BackendResponse | null {
  try {
    const parsed = JSON.parse(value) as unknown;
    return parsed && typeof parsed === "object"
      ? (parsed as BackendResponse)
      : null;
  } catch {
    return null;
  }
}

export async function proxyAuthenticatedAiGet(
  request: Request,
  backendPath: string,
) {
  const endpoint = getBackendEndpoint(backendPath);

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
    const backendResponse = await fetch(endpoint, {
      method: "GET",
      cache: "no-store",
      signal: request.signal,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
    });
    const responseBody = parseBackendResponse(await backendResponse.text());

    if (!backendResponse.ok) {
      const authenticationFailure =
        backendResponse.status === 401 || backendResponse.status === 403;
      const message =
        typeof responseBody?.message === "string" && responseBody.message.trim()
          ? responseBody.message
          : authenticationFailure
            ? "Your session has expired. Please log in again."
            : "Unable to retrieve AI conversations right now.";

      return NextResponse.json(
        {
          statusCode:
            typeof responseBody?.statusCode === "number"
              ? responseBody.statusCode
              : backendResponse.status,
          ...(authenticationFailure ? { code: "AUTH_REQUIRED" } : {}),
          message,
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
