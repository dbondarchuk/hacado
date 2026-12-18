import type { InsightCandidate } from "@hacado/types/avo-insights";
import assert from "node:assert/strict";
import { test } from "node:test";
import { insightEmailFacts } from "./insight-email-facts";

test("individual insight emails use supported placeholders without private example values", () => {
  const candidate = {
    target: { type: "appointment", appointmentId: "a", customerId: "c" },
    facts: {
      customer: { value: "Alice" },
      service: { value: "Massage" },
      member: { value: "Jane" },
      date: { value: "2026-01-01" },
      balance: { value: 55 },
      visits: { value: 7 },
    },
  } as InsightCandidate;

  assert.deepEqual(insightEmailFacts(candidate), {
    customer: "{{customer.name}}",
    service: "{{service.name}}",
    member: "{{member.name}}",
    date: "{{dateTime.full}}",
    balance: "{{totalAmountLeftToPayFormatted}}",
  });

  assert.deepEqual(
    insightEmailFacts({
      ...candidate,
      target: { type: "customer", customerId: "c" },
    }),
    { customer: "{{customer.name}}" },
  );

  assert.deepEqual(
    insightEmailFacts({
      ...candidate,
      target: { type: "customer", customerId: "c", giftCardId: "g" },
      facts: { expiresAt: { value: "2026-12-31" } },
    }),
    {
      customer: "{{customer.name}}",
      code: "{{giftCard.code}}",
      balance: "{{giftCard.amountLeftFormatted}}",
      amount: "{{giftCard.amountFormatted}}",
      issuedAt: "{{giftCard.createdAt.date}}",
      expiresAt: "{{giftCard.expiresAt.date}}",
    },
  );
});
