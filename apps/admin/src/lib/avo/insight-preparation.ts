import { getActor } from "@/app/utils";
import { getLoggerFactory } from "@hacado/logger";
import {
  availableAppInsightActions,
  reusableInsightEmailContent,
} from "@hacado/services/avo-insights";

import {
  insightCollections,
  insightId,
  queueInsightPreparation,
  runInsightExecution,
} from "@hacado/services/avo-insights";
import { getDbConnection } from "@hacado/services/database";
import type {
  InsightAsset,
  InsightExecution,
  InsightMaterialReference,
  InsightPreparation,
} from "@hacado/types/avo-insights";
import { insightFactValue } from "@hacado/types/avo-insights";

import { pageSchema } from "@hacado/types/pages";
import { templateSchema } from "@hacado/types/templates";
import { hasPermission } from "@hacado/utils/permissions";
import { randomUUID } from "node:crypto";
import { getInsightAccess } from "./insight-access";

export async function prepareInsight(
  input: {
    insightId: string;
    revision: string;
    assets: InsightAsset[];
    brief: string;
    rememberSelection?: boolean;
    regenerate?: boolean;
    materialReferences?: InsightMaterialReference[];
    selectionAssets?: InsightAsset[];
  },
  _signal?: AbortSignal,
) {
  let logger = getLoggerFactory("AvoInsightPreparation")("prepare");
  logger.debug(
    {
      event: "function.enter",
      insightId: input.insightId,
      assetCount: input.assets.length,
      regenerate: !!input.regenerate,
    },
    "Insight preparation requested",
  );

  try {
    logger.debug(
      { insightId: input.insightId, stage: "load_access" },
      "Loading insight preparation access",
    );

    const { service, access } = await getInsightAccess();
    logger = getLoggerFactory(
      "AvoInsightPreparation",
      service.organizationId,
    )("prepare");

    logger.debug(
      { insightId: input.insightId, stage: "queue_materials" },
      "Queueing insight material preparation",
    );

    const preparations = await queueInsightPreparation(service, access, input);
    logger.debug(
      {
        event: "function.return",
        insightId: input.insightId,
        count: preparations.length,
      },
      "Insight preparation accepted",
    );

    return preparations;
  } catch (err) {
    logger.error(
      { event: "function.error", err, insightId: input.insightId },
      "Insight preparation request failed",
    );

    throw err;
  }
}

export async function executeInsight(input: {
  insightId: string;
  revision: string;
  preparationId?: string;
  action: "save" | "app";
  insightActionId?: string;
}) {
  const { service, access, services } = await getInsightAccess();
  const logger = getLoggerFactory(
    "AvoInsightActions",
    service.organizationId,
  )("execute");

  const reject = (reason: string, message: string): never => {
    logger.warn(
      { insightId: input.insightId, action: input.action, reason },
      "Insight action rejected",
    );

    throw new Error(message);
  };

  logger.debug(
    {
      event: "function.enter",
      insightId: input.insightId,
      action: input.action,
      preparationId: input.preparationId,
    },
    "Insight action requested",
  );

  logger.debug(
    { insightId: input.insightId, stage: "revalidate_insight" },
    "Revalidating insight action",
  );

  const insight = await service.get(input.insightId, access, true);
  if (insight.revision !== input.revision) {
    reject("revision_changed", "Insight changed; review the current evidence");
  }

  logger.debug(
    { insightId: input.insightId, stage: "connect_database" },
    "Opening insight preparation collection",
  );

  const db = await getDbConnection();
  const preparations = db.collection<InsightPreparation>(
    insightCollections.preparations,
  );

  logger.debug(
    {
      insightId: input.insightId,
      preparationId: input.preparationId,
      stage: "load_preparation",
    },
    "Loading prepared insight material",
  );

  const preparation = input.preparationId
    ? await preparations.findOne({
        _id: input.preparationId,
        organizationId: service.organizationId,
        insightId: insight._id,
        revision: insight.revision,
        status: "ready",
      })
    : null;

  if (input.action !== "app" && !preparation) {
    reject("preparation_unavailable", "Prepared content not found");
  }

  if (
    preparation &&
    !(await service.allowedAssets(insight, access)).includes(preparation.asset)
  ) {
    reject("material_inaccessible", "Preparation is no longer accessible");
  }

  if (
    input.action === "save" &&
    preparation?.asset === "email" &&
    preparation.result?.id
  ) {
    reject(
      "template_already_saved",
      "This email has already been saved as a template",
    );
  }

  const appAction =
    input.action === "app"
      ? (
          await availableAppInsightActions(
            {
              organizationId: service.organizationId,
              services,
              now: new Date(),
            },
            insight,
            access,
          )
        ).find((action) => action.id === input.insightActionId)
      : undefined;

  if (input.action === "app" && !appAction) {
    reject("app_action_unavailable", "Insight action is unavailable");
  }

  const _id = insightId(
    service.organizationId,
    insight._id,
    `${input.action}:${input.insightActionId ?? preparation?._id ?? insight.revision}`,
  );

  const executions = db.collection<InsightExecution>(
    insightCollections.executions,
  );

  const execution: InsightExecution = {
    _id,
    organizationId: service.organizationId,
    insightId: insight._id,
    preparationId: preparation?._id,
    revision: insight.revision,
    memberId: access.user.memberId,
    status: "executing",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  logger.debug(
    {
      insightId: insight._id,
      executionId: execution._id,
      action: input.action,
      stage: "claim_execution",
    },
    "Claiming insight action execution",
  );

  const recorded = await runInsightExecution(
    executions,
    execution,
    async () => {
      const data = preparation?.result?.data ?? {};
      const settings = (data.settings ?? {}) as Record<string, unknown>;
      const actor = await getActor();
      if (input.action === "app") {
        logger.debug(
          {
            insightId: insight._id,
            actionId: input.insightActionId,
            stage: "execute_app_action",
          },
          "Executing insight app action",
        );

        const { executeAppInsightAction } = await import(
          "@hacado/services/avo-insights"
        );

        await executeAppInsightAction(
          { organizationId: service.organizationId, services, now: new Date() },
          insight,
          appAction!,
        );
      } else if (
        preparation!.asset === "page" ||
        preparation!.asset === "banner"
      ) {
        if (!hasPermission(access.user, "page", "update")) {
          reject("page_permission_denied", "Forbidden");
        }

        const title = String(
          settings.title ??
            insightFactValue(insight.facts.occasion) ??
            "Avo draft",
        );

        const page = pageSchema.parse({
          ...settings,
          title,
          slug: String(settings.slug ?? `avo-${randomUUID().slice(0, 8)}`),
          description: String(settings.description ?? title),
          keywords: String(settings.keywords ?? title),
          content: data.content,
          published: false,
          publishDate: new Date(),
        });

        if (!(await services.pagesService.checkUniqueSlug(page.slug))) {
          reject(
            "page_slug_in_use",
            "The destination URL is already in use. Prepare a fresh page before saving.",
          );
        }

        logger.debug(
          {
            insightId: insight._id,
            preparationId: preparation!._id,
            stage: "create_page",
          },
          "Creating insight page draft",
        );

        const saved = await services.pagesService.createPage(page, actor);
        preparation!.result = {
          ...preparation!.result,
          id: saved._id,
          editHref: `/dashboard/pages/${saved._id}`,
        };
      } else if (preparation!.asset === "email") {
        if (!hasPermission(access.user, "communication", "send")) {
          reject("communication_permission_denied", "Forbidden");
        }

        const template = templateSchema.parse({
          name: `Avo ${String(insightFactValue(insight.facts.occasion) ?? insight.detectorId)} ${randomUUID().slice(0, 6)}`,
          type: "email",
          subject: String(
            settings.subject ??
              settings.title ??
              insightFactValue(insight.facts.occasion) ??
              "Your appointment",
          ),
          value: reusableInsightEmailContent(
            insight,
            preparation!,
            access.user.language,
          ),
        });

        logger.debug(
          {
            insightId: insight._id,
            preparationId: preparation!._id,
            stage: "create_template",
          },
          "Creating insight email template",
        );

        const saved = await services.templatesService.createTemplate(
          template,
          actor,
        );

        preparation!.result = {
          ...preparation!.result,
          id: saved._id,
          editHref: `/dashboard/templates/${saved._id}`,
        };
      } else if (preparation!.asset.startsWith("app:")) {
        logger.debug(
          {
            insightId: insight._id,
            preparationId: preparation!._id,
            asset: preparation!.asset,
            stage: "save_app_material",
          },
          "Saving insight app material",
        );

        const { savePreparedAppAsset } = await import(
          "@hacado/services/avo-insights"
        );

        const saved = await savePreparedAppAsset(
          services,
          preparation!.asset,
          data,
          { insight, actor, preparationId: preparation!._id },
        );

        preparation!.result = { ...preparation!.result, ...saved };
      }

      if (preparation) {
        logger.debug(
          {
            insightId: insight._id,
            preparationId: preparation._id,
            stage: "persist_result",
          },
          "Saving insight action result",
        );

        await preparations.updateOne(
          { _id: preparation._id },
          { $set: { result: preparation.result, updatedAt: new Date() } },
        );
      }
    },
  );

  logger.debug(
    {
      event: "function.return",
      insightId: insight._id,
      executionId: recorded._id,
      status: recorded.status,
    },
    "Insight action completed",
  );

  return { execution: recorded, preparation };
}
