import type {
  Breadcrumb,
  BrowserOptions,
  ErrorEvent,
  ExhaustiveDataCollection,
} from "@sentry/nextjs";

type StreamedSpan = Parameters<
  NonNullable<BrowserOptions["beforeSendSpan"]>
>[0];

const REDACTED_ERROR_MESSAGE = "[Error details removed]";
const SAFE_SPAN_ATTRIBUTES = new Set([
  "http.request.method",
  "http.response.status_code",
  "http.method",
  "http.status_code",
  "sentry.origin",
  "sentry.op",
]);
const SAFE_ROUTE_SEGMENTS = new Set([
  "account-security",
  "accounts",
  "agreement",
  "ai",
  "all",
  "api",
  "auth",
  "backend",
  "chat",
  "conversations",
  "dashboard",
  "deposit",
  "forgot-password",
  "funds",
  "history",
  "interview",
  "kyc",
  "login",
  "logout",
  "market-news",
  "markets",
  "messages",
  "notifications",
  "payment-method",
  "persistent",
  "profile",
  "proxy",
  "refresh",
  "register",
  "reports",
  "settings",
  "slideshow",
  "tanstack",
  "tradepro-ai",
  "transactions",
  "transfer",
  "withdraw",
  "withdrawal",
]);

export const SENTRY_DATA_COLLECTION: ExhaustiveDataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  frameContextLines: 0,
};

function sanitizePathSegment(segment: string): string {
  const decoded = decodeURIComponent(segment);

  return SAFE_ROUTE_SEGMENTS.has(decoded.toLowerCase()) ? decoded : "[id]";
}

export function sanitizeSentryUrl(value: string): string {
  try {
    const parsed = new URL(value, "https://tradepro.invalid");
    const pathname = parsed.pathname
      .split("/")
      .map((segment) => (segment ? sanitizePathSegment(segment) : segment))
      .join("/");

    return value.startsWith("http")
      ? `${parsed.protocol}//${parsed.host}${pathname}`
      : pathname;
  } catch {
    return "[url removed]";
  }
}

function sanitizeTransactionName(value: string | undefined): string | undefined {
  if (!value) return undefined;

  const methodMatch = value.match(/^(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\s+(.+)$/i);
  if (methodMatch) {
    return `${methodMatch[1].toUpperCase()} ${sanitizeSentryUrl(methodMatch[2])}`;
  }

  return sanitizeSentryUrl(value);
}

export function sanitizeSentryBreadcrumb(
  breadcrumb: Breadcrumb,
): Breadcrumb | null {
  const data = breadcrumb.data;
  const sanitizedData: Record<string, unknown> = {};

  if (typeof data?.method === "string") {
    sanitizedData.method = data.method;
  }
  if (typeof data?.status_code === "number") {
    sanitizedData.status_code = data.status_code;
  }
  if (typeof data?.url === "string") {
    sanitizedData.url = sanitizeSentryUrl(data.url);
  }

  return {
    category: breadcrumb.category,
    type: breadcrumb.type,
    level: breadcrumb.level,
    timestamp: breadcrumb.timestamp,
    data: Object.keys(sanitizedData).length ? sanitizedData : undefined,
  };
}

export function sanitizeSentryEvent(event: ErrorEvent): ErrorEvent {
  delete event.user;
  delete event.extra;
  delete event.tags;
  delete event.modules;

  if (event.request) {
    event.request = {
      method: event.request.method,
      url:
        typeof event.request.url === "string"
          ? sanitizeSentryUrl(event.request.url)
          : undefined,
    };
  }

  event.transaction = sanitizeTransactionName(event.transaction);
  event.message = event.message ? REDACTED_ERROR_MESSAGE : undefined;
  event.logentry = event.logentry
    ? { message: REDACTED_ERROR_MESSAGE }
    : undefined;

  if (event.exception?.values) {
    event.exception.values = event.exception.values.map((exception) => ({
      type: exception.type,
      value: REDACTED_ERROR_MESSAGE,
      stacktrace: exception.stacktrace
        ? {
            frames: exception.stacktrace.frames?.map((frame) => ({
              filename: frame.filename,
              function: frame.function,
              lineno: frame.lineno,
              colno: frame.colno,
              in_app: frame.in_app,
            })),
          }
        : undefined,
    }));
  }

  event.breadcrumbs = event.breadcrumbs
    ?.map(sanitizeSentryBreadcrumb)
    .filter((breadcrumb): breadcrumb is Breadcrumb => breadcrumb !== null);

  event.contexts = event.contexts
    ? {
        trace: event.contexts.trace,
        runtime: event.contexts.runtime,
      }
    : undefined;

  return event;
}

export function sanitizeSentrySpan(span: StreamedSpan): StreamedSpan {
  const sanitizedAttributes = Object.fromEntries(
    Object.entries(span.attributes ?? {}).filter(([key]) =>
      SAFE_SPAN_ATTRIBUTES.has(key),
    ),
  );
  const spanOperation = span.attributes?.["sentry.op"];
  const isHttpSpan =
    (typeof spanOperation === "string" && spanOperation.startsWith("http")) ||
    span.name.startsWith("http");

  return {
    ...span,
    name: isHttpSpan
      ? sanitizeTransactionName(span.name) ?? "HTTP request"
      : typeof spanOperation === "string"
        ? spanOperation
        : "operation",
    attributes: sanitizedAttributes,
    links: undefined,
  };
}
