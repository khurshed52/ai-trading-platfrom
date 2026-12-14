import { expect, test } from "@playwright/test";
import type { BrowserOptions, ErrorEvent } from "@sentry/nextjs";

import { createSentryRuntimeOptions } from "@/lib/sentry/config";
import {
  sanitizeSentryBreadcrumb,
  sanitizeSentryEvent,
  sanitizeSentrySpan,
  SENTRY_DATA_COLLECTION,
} from "@/lib/sentry/privacy";

type StreamedSpan = Parameters<
  NonNullable<BrowserOptions["beforeSendSpan"]>
>[0];

const PRIVATE_EMAIL = "qa.customer@example.test";
const PRIVATE_TOKEN = "eyJhbGciOiJIUzI1NiJ9.synthetic-jwt.signature";
const PRIVATE_ACCOUNT = "1234567890123456";
const PRIVATE_BALANCE = "98765.43 USD";
const PRIVATE_PROMPT = "Show my private balance and withdrawal history";

function expectPrivateValuesRemoved(value: unknown): void {
  const serialized = JSON.stringify(value);

  for (const privateValue of [
    PRIVATE_EMAIL,
    PRIVATE_TOKEN,
    PRIVATE_ACCOUNT,
    PRIVATE_BALANCE,
    PRIVATE_PROMPT,
  ]) {
    expect(serialized).not.toContain(privateValue);
  }
}

test("scrubs financial and authentication data from error events", () => {
  const event: ErrorEvent = {
    type: undefined,
    message: `${PRIVATE_PROMPT}: ${PRIVATE_BALANCE}`,
    user: { email: PRIVATE_EMAIL, id: PRIVATE_ACCOUNT },
    tags: { account: PRIVATE_ACCOUNT },
    extra: { token: PRIVATE_TOKEN, prompt: PRIVATE_PROMPT },
    request: {
      url: `https://tradepro.test/api/accounts/${PRIVATE_ACCOUNT}?token=${PRIVATE_TOKEN}`,
      method: "GET",
      headers: { authorization: `Bearer ${PRIVATE_TOKEN}` },
      cookies: { session: PRIVATE_TOKEN },
      data: { balance: PRIVATE_BALANCE },
    },
    exception: {
      values: [
        {
          type: "Error",
          value: `${PRIVATE_EMAIL} ${PRIVATE_BALANCE}`,
          stacktrace: {
            frames: [
              {
                filename: "app/api/accounts/route.ts",
                function: "GET",
                vars: { token: PRIVATE_TOKEN },
                context_line: PRIVATE_PROMPT,
              },
            ],
          },
        },
      ],
    },
    breadcrumbs: [
      {
        category: "fetch",
        message: PRIVATE_PROMPT,
        data: {
          url: `https://tradepro.test/accounts/${PRIVATE_ACCOUNT}?email=${PRIVATE_EMAIL}`,
          body: PRIVATE_BALANCE,
        },
      },
    ],
  };

  const sanitized = sanitizeSentryEvent(event);

  expectPrivateValuesRemoved(sanitized);
  expect(sanitized.request).toEqual({
    method: "GET",
    url: "https://tradepro.test/api/accounts/[id]",
  });
  expect(sanitized.exception?.values?.[0]?.type).toBe("Error");
  expect(sanitized.exception?.values?.[0]?.stacktrace?.frames?.[0]?.filename).toBe(
    "app/api/accounts/route.ts",
  );
});

test("keeps only a minimal sanitized breadcrumb", () => {
  const breadcrumb = sanitizeSentryBreadcrumb({
    category: "fetch",
    type: "http",
    message: `${PRIVATE_PROMPT} ${PRIVATE_BALANCE}`,
    data: {
      method: "POST",
      status_code: 200,
      url: `https://tradepro.test/withdrawals/${PRIVATE_ACCOUNT}?token=${PRIVATE_TOKEN}`,
      request_body: PRIVATE_PROMPT,
    },
  });

  expect(breadcrumb).toEqual({
    category: "fetch",
    type: "http",
    level: undefined,
    timestamp: undefined,
    data: {
      method: "POST",
      status_code: 200,
      url: "https://tradepro.test/[id]/[id]",
    },
  });
  expectPrivateValuesRemoved(breadcrumb);
});

test("removes sensitive attributes from performance spans", () => {
  const span: StreamedSpan = {
    trace_id: "a".repeat(32),
    span_id: "b".repeat(16),
    name: `http.client GET https://tradepro.test/accounts/${PRIVATE_ACCOUNT}?token=${PRIVATE_TOKEN}`,
    start_timestamp: 1,
    end_timestamp: 2,
    status: "ok",
    is_segment: false,
    attributes: {
      "sentry.op": "http.client",
      "http.request.method": "GET",
      "http.request.body": PRIVATE_PROMPT,
      "user.email": PRIVATE_EMAIL,
      "gen_ai.prompt": PRIVATE_PROMPT,
      balance: PRIVATE_BALANCE,
    },
  };

  const sanitized = sanitizeSentrySpan(span);

  expect(sanitized.attributes).toEqual({
    "sentry.op": "http.client",
    "http.request.method": "GET",
  });
  expectPrivateValuesRemoved(sanitized);
});

test("disables collection in tests and explicitly denies sensitive SDK categories", () => {
  const originalDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  const originalEnvironment = process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT;

  process.env.NEXT_PUBLIC_SENTRY_DSN = "https://public@example.ingest.sentry.io/1";
  process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT = "test";

  try {
    expect(createSentryRuntimeOptions().enabled).toBe(false);
  } finally {
    process.env.NEXT_PUBLIC_SENTRY_DSN = originalDsn;
    process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT = originalEnvironment;
  }

  expect(SENTRY_DATA_COLLECTION).toMatchObject({
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    stackFrameVariables: false,
    frameContextLines: 0,
  });
});
