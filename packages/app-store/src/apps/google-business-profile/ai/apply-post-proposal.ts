import type { AvoProposal } from "@hacado/ai-avo/contracts";
import {
  GBP_POST_CTA_ACTIONS,
  type GbpPostCtaAction,
  type GbpPostTopic,
} from "../models";
import type { GbpPostAiDraftContext, GbpPostAiProposal } from "./post-schema";

function isAvoProposal(
  proposal: AvoProposal | GbpPostAiProposal,
): proposal is AvoProposal {
  return "kind" in proposal && "payload" in proposal;
}

export function asGbpPostFields(
  proposal: AvoProposal | GbpPostAiProposal | Record<string, unknown>,
): Partial<GbpPostAiProposal> {
  if (
    proposal &&
    typeof proposal === "object" &&
    isAvoProposal(proposal as AvoProposal)
  ) {
    const payload = (proposal as AvoProposal).payload;
    if (!payload || typeof payload !== "object") return {};

    const record = payload as Record<string, unknown>;
    const nested = record.proposal;
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      return nested as Partial<GbpPostAiProposal>;
    }

    return record as Partial<GbpPostAiProposal>;
  }

  return (proposal ?? {}) as Partial<GbpPostAiProposal>;
}

export function applyGbpPostProposal(
  draft: GbpPostAiDraftContext,
  proposal: AvoProposal | GbpPostAiProposal | Record<string, unknown>,
): GbpPostAiDraftContext {
  const fields = asGbpPostFields(proposal);
  const topicType = fields.topicType;

  return {
    ...draft,
    ...(fields.summary != null ? { summary: fields.summary } : {}),
    ...(topicType === "STANDARD" ||
    topicType === "EVENT" ||
    topicType === "OFFER"
      ? { topicType: topicType as GbpPostTopic }
      : {}),
    ...(fields.ctaUrl != null ? { ctaUrl: fields.ctaUrl } : {}),
    ...(fields.ctaActionType &&
    GBP_POST_CTA_ACTIONS.includes(fields.ctaActionType as GbpPostCtaAction)
      ? { ctaActionType: fields.ctaActionType as GbpPostCtaAction }
      : {}),
    ...(fields.assetPath != null ? { assetPath: fields.assetPath } : {}),
    ...(fields.eventTitle != null ? { eventTitle: fields.eventTitle } : {}),
    ...(fields.eventStartDate != null
      ? { eventStartDate: fields.eventStartDate }
      : {}),
    ...(fields.eventEndDate != null
      ? { eventEndDate: fields.eventEndDate }
      : {}),
  };
}
