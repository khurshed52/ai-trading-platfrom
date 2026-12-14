import type { BrowserOptions, NodeOptions } from "@sentry/nextjs";

import {
  sanitizeSentryBreadcrumb,
  sanitizeSentryEvent,
  sanitizeSentrySpan,
  SENTRY_DATA_COLLECTION,
} from "./privacy";

type SentryRuntimeOptions = Pick<
  BrowserOptions & NodeOptions,
  | "dsn"
  | "enabled"
  | "environment"
  | "tracesSampleRate"
  | "dataCollection"
  | "beforeSend"
  | "beforeBreadcrumb"
  | "beforeSendSpan"
  | "beforeSendLog"
>;

function getSentryEnvironment(): string {
  return (
    process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ??
    process.env.VERCEL_ENV ??
    process.env.NODE_ENV ??
    "development"
  );
}

export function createSentryRuntimeOptions(): SentryRuntimeOptions {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim();
  const environment = getSentryEnvironment();

  return {
    dsn,
    enabled: Boolean(dsn) && environment !== "test",
    environment,
    tracesSampleRate: environment === "production" ? 0.1 : 1,
    dataCollection: SENTRY_DATA_COLLECTION,
    beforeSend(event, hint) {
      hint.attachments = [];
      return sanitizeSentryEvent(event);
    },
    beforeBreadcrumb: sanitizeSentryBreadcrumb,
    beforeSendSpan: sanitizeSentrySpan,
    beforeSendLog: () => null,
  };
}
