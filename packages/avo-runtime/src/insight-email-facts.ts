import type { InsightCandidate } from "@hacado/types/avo-insights";
import { insightFactValues } from "@hacado/types/avo-insights";

/** Personal facts must stay dynamic when an insight email is reused. */
export function insightEmailFacts(insight: InsightCandidate) {
  if (
    insight.target?.type !== "customer" &&
    insight.target?.type !== "appointment"
  ) {
    return insightFactValues(insight.facts);
  }

  const facts: Record<string, string> = { customer: "{{customer.name}}" };
  if (insight.target.type === "customer" && insight.target.giftCardId) {
    facts.code = "{{giftCard.code}}";
    facts.balance = "{{giftCard.amountLeftFormatted}}";
    facts.amount = "{{giftCard.amountFormatted}}";
    facts.issuedAt = "{{giftCard.createdAt.date}}";
    if (insight.facts.expiresAt?.value) {
      facts.expiresAt = "{{giftCard.expiresAt.date}}";
    }
  }

  if (insight.target.type === "appointment") {
    if (insight.facts.service) facts.service = "{{service.name}}";
    if (insight.facts.member) facts.member = "{{member.name}}";
    if (insight.facts.date) facts.date = "{{dateTime.full}}";
    if (insight.facts.amount) facts.amount = "{{totalPriceFormatted}}";
    if (insight.facts.balance) {
      facts.balance = "{{totalAmountLeftToPayFormatted}}";
    }
  }

  return facts;
}
