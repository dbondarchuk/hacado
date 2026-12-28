import { sessionCanUseFeature } from "@/lib/billing/subscription-plan-access";
import {
  getAIProvider,
  resolveModelForTask,
  trackUsage,
} from "@hacado/ai-core";
import { getLoggerFactory } from "@hacado/logger";
import { visibleInsightFacts } from "@hacado/types/avo-insights";
import { hasPermission } from "@hacado/utils/permissions";
import { DateTime } from "luxon";
import { randomBytes } from "node:crypto";
import {
  buildDiscountSuggestion,
  parseDiscountSuggestion,
} from "./discount-suggestion";
import { getInsightAccess } from "./insight-access";

export async function draftInsightDiscount(
  input: { insightId: string; revision: string; brief: string },
  signal?: AbortSignal,
) {
  const { service, access, services } = await getInsightAccess();
  const logger = getLoggerFactory(
    "AvoInsightDiscount",
    service.organizationId,
  )("draft");

  logger.debug({ insightId: input.insightId }, "Preparing discount suggestion");
  if (
    !sessionCanUseFeature({ user: access.user }, "discounts") ||
    !hasPermission(access.user, "discount", "create")
  ) {
    logger.debug(
      { insightId: input.insightId, reason: "access_denied" },
      "Discount suggestion rejected",
    );

    throw new Error("Discounts are not available for this user");
  }

  const insight = await service.get(input.insightId, access, true);
  if (insight.revision !== input.revision) {
    logger.debug(
      { insightId: input.insightId, reason: "revision_changed" },
      "Discount suggestion rejected",
    );

    throw new Error("Insight changed; review the current evidence");
  }

  if (!(await service.allowedAssets(insight, access)).includes("discount")) {
    logger.debug(
      { insightId: input.insightId, reason: "material_unavailable" },
      "Discount suggestion rejected",
    );

    throw new Error("Discount material is not available for this insight");
  }

  const general =
    await services.configurationService.getConfiguration("general");

  const now = DateTime.now().setZone(general.timeZone);
  if (!now.isValid) {
    logger.warn(
      { insightId: input.insightId, reason: "invalid_time_zone" },
      "Discount suggestion rejected",
    );

    throw new Error("Invalid business time zone");
  }

  const model = resolveModelForTask("copywriting");
  logger.debug(
    {
      insightId: input.insightId,
      provider: model.provider,
      model: model.model,
    },
    "Requesting discount suggestion",
  );

  const result = await getAIProvider(model.provider).generate({
    task: "copywriting",
    model: model.model,
    abortSignal: signal,
    maxOutputTokens: 700,
    messages: [
      {
        role: "system",
        content:
          "Propose a business discount for the owner's review. Return only a JSON object with keys name, type, value, code, startDate, endDate, noExpiry, maxUsage, maxUsagePerCustomer, unlimitedPerCustomer. Type is percentage or amount. Use null for terms not explicitly supplied in the brief; do not infer specific restrictions or dates. Use a short appropriate offer name. Value is a positive whole number (percentage points or currency amount). startDate and endDate are YYYY-MM-DD. Set noExpiry or unlimitedPerCustomer to true only when explicitly requested; otherwise null. Do not include explanations or markdown.",
      },
      {
        role: "user",
        content: `Business: ${general.name}. Language: ${access.user.language}. Currency: ${general.currency}. Today: ${now.toISODate()}. Insight: ${insight.detectorId}. Facts: ${JSON.stringify(Object.fromEntries(visibleInsightFacts(insight.facts).map(([key, fact]) => [key, fact.value])))}. Owner brief: ${input.brief || "No additional instructions."}`,
      },
    ],
  });

  await trackUsage({
    organizationId: service.organizationId,
    builder: "text-message",
    task: "copywriting",
    provider: result.provider,
    model: result.model,
    success: true,
    usage: result.usage,
    modelCalls: 1,
    toolCalls: 0,
    retries: 0,
    escalations: 0,
    durationMs: result.durationMs,
    timestamp: new Date().toISOString(),
    workflow: "avo-insights",
    operationType: "discount",
  });

  const proposal = parseDiscountSuggestion(result.text);
  let code = proposal.code?.trim();
  if (code && (await services.catalogService.getDiscountByCode(code))) {
    logger.debug(
      { insightId: input.insightId, reason: "code_in_use" },
      "Discount suggestion rejected",
    );

    throw new Error(
      "That discount code already exists; choose it from the list or request another code",
    );
  }

  if (!code) {
    for (let i = 0; i < 10; i++) {
      const candidate = `WELCOME${randomBytes(3).toString("hex").toUpperCase()}`;
      if (!(await services.catalogService.getDiscountByCode(candidate))) {
        code = candidate;
        break;
      }
    }
  }

  if (!code) {
    logger.warn(
      { insightId: input.insightId, reason: "code_generation_exhausted" },
      "Discount suggestion rejected",
    );

    throw new Error("Unable to generate an unused discount code");
  }

  logger.debug({ insightId: input.insightId }, "Discount suggestion prepared");
  return buildDiscountSuggestion(proposal, code, now);
}
