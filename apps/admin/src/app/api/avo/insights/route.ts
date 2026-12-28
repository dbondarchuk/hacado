import { getInsightAccess } from "@/lib/avo/insight-access";
import { draftInsightDiscount } from "@/lib/avo/insight-discount";
import { executeInsight, prepareInsight } from "@/lib/avo/insight-preparation";
import { checkRateLimit } from "@hacado/ai-core";
import { getLoggerFactory } from "@hacado/logger";
import {
  availableAppInsightActions,
  getInsightEmailAction,
  queueInsightEmail,
  regionalOccasionOptions,
} from "@hacado/services/avo-insights";
import type {
  InsightDetailResponse,
  InsightFeedResponse,
} from "@hacado/types/avo-insights";

import { hasPermission } from "@hacado/utils/permissions";
import { NextRequest, NextResponse } from "next/server";
import { requestSchema } from "./request-schema";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function failure(error: unknown) {
  const message = error instanceof Error ? error.message : "Request failed";
  getLoggerFactory("AvoInsightsAPI")("request").error(
    { err: error },
    "Insight request failed",
  );

  return NextResponse.json(
    { error: message },
    {
      status:
        message === "Unauthorized"
          ? 401
          : message.includes("Forbidden")
            ? 403
            : message.includes("not found")
              ? 404
              : 409,
    },
  );
}

/**
 * @openapi
 * tags:
 *   - Avo
 * summary: List insights or get insight details
 * description: When insight is supplied, returns insight details, materials, preparations, and available actions; otherwise returns the filtered insight feed.
 * parameters:
 *   - name: insight
 *     in: query
 *     description: Insight ID for detail mode.
 *     schema:
 *       type: string
 *   - name: preparationOffset
 *     in: query
 *     description: Offset into preparations.
 *     schema:
 *       type: integer
 *       minimum: 0
 *       default: 0
 *   - name: brief
 *     in: query
 *     description: Optional material preparation brief.
 *     schema:
 *       type: string
 *   - name: member
 *     in: query
 *     description: Insight feed filter.
 *     schema:
 *       type: string
 *   - name: entityType
 *     in: query
 *     description: Insight feed filter.
 *     schema:
 *       type: string
 *   - name: entityId
 *     in: query
 *     description: Insight feed filter.
 *     schema:
 *       type: string
 *   - name: view
 *     in: query
 *     description: Insight feed filter.
 *     schema:
 *       type: string
 *   - name: category
 *     in: query
 *     description: Insight feed filter.
 *     schema:
 *       type: string
 *   - name: page
 *     in: query
 *     description: One-based page number.
 *     schema:
 *       type: integer
 *       minimum: 1
 *       default: 1
 *   - name: limit
 *     in: query
 *     description: Page size.
 *     schema:
 *       type: integer
 *       minimum: 1
 *       maximum: 100
 *       default: 10
 * responses:
 *   "200":
 *     description: Insight feed or detail.
 *     content:
 *       application/json:
 *         schema:
 *           x-typescript-schema:
 *             module: "@hacado/types/avo-insights"
 *             export: InsightApiResponse
 *           x-typescript-component: InsightApiResponse
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: Insight access forbidden.
 *   "404":
 *     description: Insight not found.
 *   "409":
 *     description: Insight state or operation conflict.
 * x-hacado-components:
 *   AvoInsightOperationInput:
 *     x-zod-schema:
 *       module: ./request-schema
 *       export: requestSchema
 *       unrepresentable: date-or-any
 */
export async function GET(request: NextRequest) {
  let logger = getLoggerFactory("AvoInsightsAPI")("GET");
  logger.debug({ event: "function.enter" }, "Insight request received");
  try {
    const { service, access, services } = await getInsightAccess();
    logger = getLoggerFactory("AvoInsightsAPI", service.organizationId)("GET");
    const params = request.nextUrl.searchParams;
    const id = params.get("insight");
    if (id) {
      logger.debug({ insightId: id }, "Loading insight details");
      const insight = await service.get(id, access, false, true);
      const actionable =
        insight.status === "active" &&
        +new Date(insight.expiresAt) > Date.now();

      const materialSelection = await service.materialSelection(id, access);
      const requestedOffset = Number(params.get("preparationOffset") ?? 0);
      const offset =
        Number.isSafeInteger(requestedOffset) && requestedOffset >= 0
          ? requestedOffset
          : 0;

      const preparations = await service.preparations(id, access, offset);

      return NextResponse.json({
        insight,
        assets: await service.allowedAssets(insight, access),
        materials: await service.materialDefinitions(access, insight),
        materialSelection,
        preparations: preparations.items,
        preparationsHasMore: preparations.hasMore,
        preparationSummary: await service.preparationSummary(
          insight,
          access,
          params.get("brief") ?? materialSelection?.brief ?? "",
        ),
        emailAction: getInsightEmailAction(insight),
        materialStatus: await service.materialStatus(
          insight._id,
          insight.revision,
        ),
        appActions: actionable
          ? await availableAppInsightActions(
              {
                organizationId: service.organizationId,
                services,
                now: new Date(),
              },
              insight,
              access,
            )
          : [],
      } satisfies InsightDetailResponse);
    }

    logger.debug(
      { view: params.get("view"), category: params.get("category") },
      "Loading insight feed",
    );

    const feed = await service.list(access, {
      memberId: params.get("member") ?? undefined,
      entityType: params.get("entityType") ?? undefined,
      entityId: params.get("entityId") ?? undefined,
      view: params.get("view") ?? undefined,
      category: params.get("category") ?? undefined,
      page: Math.min(1_000_000, Math.max(1, Number(params.get("page")) || 1)),
      limit: Math.min(100, Math.max(1, Number(params.get("limit")) || 10)),
    });

    const general =
      await services.configurationService.getConfiguration("general");

    return NextResponse.json({
      ...feed,
      settings: await service.settings(),
      canManage: hasPermission(access.user, "settings", "update"),
      regionalOccasions: regionalOccasionOptions(
        general.address?.addressCountry ?? general.country,
        general.address?.addressRegion,
      ),
    } satisfies InsightFeedResponse);
  } catch (error) {
    return failure(error);
  }
}

/**
 * @openapi
 * tags:
 *   - Avo
 * summary: Perform an insight operation
 * description: The operation field selects preference, dismissMany, prepare, execute, settings, emailDraft, useEmailTemplate, sendEmail, resolution, or refresh. Each operation has its own required fields. Settings updates require settings update permission; operations are rate limited.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/AvoInsightOperationInput"
 * responses:
 *   "200":
 *     description: Operation result.
 *     content:
 *       application/json:
 *         schema:
 *           x-typescript-schema:
 *             module: "@hacado/types/avo-insights"
 *             export: InsightOperationResponse
 *           x-typescript-component: InsightOperationResponse
 *   "202":
 *     description: Material preparation accepted.
 *     content:
 *       application/json:
 *         schema:
 *           x-typescript-schema:
 *             module: "@hacado/types/avo-insights"
 *             export: InsightPreparationAccepted
 *           x-typescript-component: InsightPreparationAccepted
 *   "400":
 *     description: Invalid operation input.
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: Insight access forbidden.
 *   "404":
 *     description: Insight not found.
 *   "409":
 *     description: Insight state or operation conflict.
 *   "429":
 *     description: Rate limit exceeded.
 */
export async function POST(request: NextRequest) {
  let logger = getLoggerFactory("AvoInsightsAPI")("POST");
  logger.debug({ event: "function.enter" }, "Insight operation received");
  try {
    const { service, access, services } = await getInsightAccess();
    logger = getLoggerFactory("AvoInsightsAPI", service.organizationId)("POST");
    const parsed = requestSchema.safeParse(await request.json());
    if (!parsed.success) {
      logger.warn({ reason: "invalid_request" }, "Insight operation rejected");
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const input = parsed.data;
    logger.debug(
      { organizationId: service.organizationId, operation: input.operation },
      "Insight operation validated",
    );

    const rate = checkRateLimit({
      key: `avo-insights:${service.organizationId}:${access.user.id}:${input.operation}`,
      limit: ["prepare", "draftDiscount"].includes(input.operation) ? 6 : 60,
      windowMs: 60_000,
    });

    if (!rate.allowed) {
      logger.warn(
        {
          organizationId: service.organizationId,
          operation: input.operation,
          reason: "rate_limited",
        },
        "Insight operation rejected",
      );

      return NextResponse.json(
        { error: "Rate limit exceeded" },
        { status: 429 },
      );
    }

    if (input.operation === "settings") {
      if (!hasPermission(access.user, "settings", "update")) {
        throw new Error("Forbidden");
      }

      await service.setSettings(input);
      if (input.enabled) {
        await services.jobService.scheduleJob({
          type: "core",
          requestType: "avo-insights",
          executeAt: "now",
          payload: { force: true, trigger: "manual" },
        });
      }

      return NextResponse.json({ ok: true });
    }

    if (input.operation === "dismissMany") {
      await service.dismissFiltered(access, input);

      return NextResponse.json({ ok: true });
    }

    if (input.operation === "preference") {
      await service.preference(
        input.insightId,
        access,
        input.action,
        input.snoozeDuration,
      );

      return NextResponse.json({ ok: true });
    }

    if (input.operation === "draftDiscount") {
      return NextResponse.json(
        await draftInsightDiscount(input, request.signal),
      );
    }

    if (input.operation === "selectMaterial") {
      const preparation = await service.selectInsightMaterial(
        input.insightId,
        input.revision,
        input.reference,
        input.brief,
        access,
        input.assets,
      );

      return NextResponse.json(preparation);
    }

    if (input.operation === "saveMaterialSelection") {
      await service.saveMaterialSelection(
        input.insightId,
        input.revision,
        input.assets,
        input.brief,
        input.materialReferences,
        access,
      );

      return NextResponse.json({ ok: true });
    }

    if (input.operation === "prepare") {
      return NextResponse.json(
        {
          preparations: await prepareInsight(input, request.signal),
        },
        { status: 202 },
      );
    }

    if (input.operation === "emailDraft") {
      return NextResponse.json(
        await service.emailDraft(input.preparationId, access),
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }

    if (input.operation === "useEmailTemplate") {
      return NextResponse.json(
        await service.prepareEmailFromTemplate(
          input.insightId,
          input.revision,
          input.templateId,
          access,
          input.materialReferences,
        ),
      );
    }

    if (input.operation === "sendEmail") {
      return NextResponse.json({
        execution: await queueInsightEmail(service, access, input),
      });
    }

    if (input.operation === "resolution") {
      await service.setResolved(
        input.insightId,
        access,
        input.revision,
        input.resolved,
      );

      return NextResponse.json({ ok: true });
    }

    if (input.operation === "execute") {
      return NextResponse.json(await executeInsight(input));
    }

    if (!(await service.settings()).enabled) {
      throw new Error("Insights are disabled");
    }

    await services.jobService.scheduleJob({
      type: "core",
      requestType: "avo-insights",
      executeAt: "now",
      payload: { force: true, trigger: "manual" },
      deduplication: {
        id: `avo-refresh-${service.organizationId}`,
        ttl: 30_000,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
