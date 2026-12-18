import { getInsightAccess } from "@/lib/avo/insight-access";
import { executeInsight, prepareInsight } from "@/lib/avo/insight-preparation";
import { checkRateLimit } from "@hacado/ai-core";
import { getLoggerFactory } from "@hacado/logger";
import {
  availableAppInsightActions,
  getInsightEmailAction,
  queueInsightEmail,
  regionalOccasionOptions,
} from "@hacado/services/avo-insights";
import { isInsightAsset } from "@hacado/types/avo-insights";
import { sendEmailCommunicationRequestSchema } from "@hacado/types/communication";

import { hasPermission } from "@hacado/utils/permissions";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

export const dynamic = "force-dynamic";
export const maxDuration = 300;
const asset = z
  .string()
  .max(200)
  .refine(isInsightAsset)
  .transform((value) => {
    if (!isInsightAsset(value)) throw new Error("Invalid material");

    return value;
  });

const requestSchema = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("preference"),
    insightId: z.string().min(1),
    action: z.enum(["read", "dismiss", "snooze", "restore"]),
    snoozeDuration: z
      .enum(["tomorrow", "three-days", "next-week"])
      .default("tomorrow"),
  }),
  z.object({
    operation: z.literal("dismissMany"),
    memberId: z.string().optional(),
    entityType: z.string().optional(),
    entityId: z.string().optional(),
    view: z
      .enum(["active", "resolved", "all", "dismissed", "snoozed"])
      .optional(),
    category: z.string().optional(),
  }),
  z.object({
    operation: z.literal("prepare"),
    insightId: z.string().min(1),
    revision: z.string().min(1),
    assets: z.array(asset).min(1).max(20),
    brief: z.string().max(2000).default(""),
    rememberSelection: z.boolean().default(true),
    regenerate: z.boolean().default(false),
  }),
  z.object({
    operation: z.literal("execute"),
    insightId: z.string().min(1),
    revision: z.string().min(1),
    preparationId: z.string().optional(),
    action: z.enum(["save", "app"]),
    insightActionId: z.string().max(100).optional(),
  }),
  z.object({
    operation: z.literal("settings"),
    enabled: z.boolean(),
    leadDays: z.number().int().min(7).max(60),
    disabledOccasions: z.array(z.string().max(100)).max(100),
    regionalOccasions: z.array(z.string().max(200)).max(100),
  }),
  z.object({
    operation: z.literal("emailDraft"),
    preparationId: z.string().min(1),
  }),
  z.object({
    operation: z.literal("useEmailTemplate"),
    insightId: z.string().min(1),
    revision: z.string().min(1),
    templateId: z.string().min(1),
  }),
  z.object({
    operation: z.literal("sendEmail"),
    preparationId: z.string().min(1),
    revision: z.string().min(1),
    message: sendEmailCommunicationRequestSchema,
    reviewedDestinations: z
      .array(
        z.object({
          appId: z.string().min(1),
          asset,
          savedId: z.string().min(1),
          url: z.string().url(),
          variable: z.string().min(1),
          templateArguments: z.record(z.string(), z.unknown()).optional(),
        }),
      )
      .max(20),
  }),
  z.object({
    operation: z.literal("resolution"),
    insightId: z.string().min(1),
    revision: z.string().min(1),
    resolved: z.boolean(),
  }),
  z.object({ operation: z.literal("refresh") }),
]);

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
      });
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
    });
  } catch (error) {
    return failure(error);
  }
}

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
      limit: input.operation === "prepare" ? 6 : 60,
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
