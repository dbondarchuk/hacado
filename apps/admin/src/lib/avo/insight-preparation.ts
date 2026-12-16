import { getActor } from "@/app/utils";
import {
  availableAppInsightActions,
  getInsightEmailAction,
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
  },
  _signal?: AbortSignal,
) {
  const { service, access } = await getInsightAccess();
  return queueInsightPreparation(service, access, input);
}

export async function executeInsight(input: {
  insightId: string;
  revision: string;
  preparationId?: string;
  action: "save" | "app";
  insightActionId?: string;
}) {
  const { service, access, services } = await getInsightAccess();
  const insight = await service.get(input.insightId, access, true);
  if (insight.revision !== input.revision)
    throw new Error("Insight changed; review the current evidence");

  const db = await getDbConnection();
  const preparations = db.collection<InsightPreparation>(
    insightCollections.preparations,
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

  if (input.action !== "app" && !preparation)
    throw new Error("Prepared content not found");

  if (
    preparation &&
    !(await service.allowedAssets(insight, access)).includes(preparation.asset)
  )
    throw new Error("Preparation is no longer accessible");

  if (
    input.action === "save" &&
    preparation?.asset === "email" &&
    getInsightEmailAction(insight) !== "template"
  )
    throw new Error(
      "Open the communication dialog to edit and send this customer email",
    );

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

  if (input.action === "app" && !appAction)
    throw new Error("Insight action is unavailable");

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

  const recorded = await runInsightExecution(
    executions,
    execution,
    async () => {
      const data = preparation?.result?.data ?? {};
      const settings = (data.settings ?? {}) as Record<string, unknown>;
      const actor = await getActor();
      if (input.action === "app") {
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
        if (!hasPermission(access.user, "page", "update"))
          throw new Error("Forbidden");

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

        if (!(await services.pagesService.checkUniqueSlug(page.slug)))
          throw new Error(
            "The destination URL is already in use. Prepare a fresh page before saving.",
          );

        const saved = await services.pagesService.createPage(page, actor);
        preparation!.result = {
          ...preparation!.result,
          id: saved._id,
          editHref: `/dashboard/pages/${saved._id}`,
        };
      } else if (preparation!.asset === "email") {
        if (!hasPermission(access.user, "communication", "send"))
          throw new Error("Forbidden");

        const template = templateSchema.parse({
          name: `Avo ${String(insightFactValue(insight.facts.occasion) ?? insight.detectorId)} ${randomUUID().slice(0, 6)}`,
          type: "email",
          subject: String(
            settings.subject ??
              settings.title ??
              insightFactValue(insight.facts.occasion) ??
              "Your appointment",
          ),
          value: data.content,
        });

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

      if (preparation)
        await preparations.updateOne(
          { _id: preparation._id },
          { $set: { result: preparation.result, updatedAt: new Date() } },
        );
    },
  );

  return { execution: recorded, preparation };
}
