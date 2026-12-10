import { expect, test } from "@playwright/test";

import { normalizeInlineOrderedLists } from "@/components/tradepro-ai/chat-workspace";

test("formats sequential inline instructions as a Markdown list", () => {
  expect(
    normalizeInlineOrderedLists(
      "Follow these steps: 1. Sign in to TradePro. 2. Open Funds. 3. Review the available methods.",
    ),
  ).toBe(
    "Follow these steps:\n\n1. Sign in to TradePro.\n2. Open Funds.\n3. Review the available methods.",
  );
});

test("does not rewrite non-sequential numbering or fenced code", () => {
  expect(normalizeInlineOrderedLists("Version 2.0 remains available."))
    .toBe("Version 2.0 remains available.");
  expect(normalizeInlineOrderedLists("```text\n1. first 2. second\n```"))
    .toBe("```text\n1. first 2. second\n```");
});
