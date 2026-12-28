import {
  getAIProvider,
  resolveModelForTask,
  trackUsage,
} from "@hacado/ai-core";
import { getLoggerFactory } from "@hacado/logger";
import {
  insightCollections,
  insightId,
  InsightPreparationRejectedError,
  isInsightPreparationInfrastructureError,
  matchingBinding,
  resolveMaterialBinding,
} from "@hacado/services/avo-insights";
import { getDbConnection } from "@hacado/services/database";
import type {
  IAvoInsightMaterialProvider,
  InsightMaterialPreparationResult,
} from "@hacado/types/apps";
import type {
  InsightAsset,
  InsightMaterialBinding,
  InsightPreparation,
} from "@hacado/types/avo-insights";
import {
  insightFactValues,
  isInsightPreparationRunning,
} from "@hacado/types/avo-insights";
import { memberEventSource } from "@hacado/types/events";
import { templateResourceDefinitions } from "@hacado/utils/template-resources";
import { getWebsiteUrl } from "@hacado/utils/website";
import { createHash, randomUUID } from "node:crypto";
import { getInsightAccessForUser } from "./insight-access";
import {
  containsLiteralTemplateValue,
  insightEmailCopy,
} from "./insight-email-copy";
import { insightEmailFacts } from "./insight-email-facts";
import { socialCaptionFacts, socialCaptionPrompt } from "./social-caption";
import { createAvoAgentToolDeps } from "./specialist-agents";

export async function runInsightPreparation(
  input: {
    insightId: string;
    revision: string;
    assets: InsightAsset[];
    brief: string;
    materialBindings?: InsightMaterialBinding[];
  },
  signal: AbortSignal | undefined,
  background: Awaited<ReturnType<typeof getInsightAccessForUser>>,
  expectedAttempts?: Record<string, string>,
) {
  const { service, services, access, apps } = background;
  const logger = getLoggerFactory(
    "AvoInsightsPreparation",
    service.organizationId,
  )("prepareMaterials");

  logger.debug(
    {
      event: "function.enter",
      insightId: input.insightId,
      assetCount: input.assets.length,
      background: !!expectedAttempts,
    },
    "Preparing insight materials",
  );

  logger.debug(
    { insightId: input.insightId, stage: "load_organization" },
    "Loading organization for insight preparation",
  );

  const org = await services.organizationService.getOrganization();
  if (!org) {
    logger.warn(
      { insightId: input.insightId, reason: "organization_unavailable" },
      "Insight material preparation rejected",
    );

    throw new InsightPreparationRejectedError("Organization not found");
  }

  const websiteUrl = getWebsiteUrl(org);
  logger.debug(
    { insightId: input.insightId, stage: "revalidate_insight" },
    "Revalidating insight for material preparation",
  );

  const insight = await service.get(input.insightId, access, true);
  if (insight.revision !== input.revision) {
    logger.warn(
      { insightId: input.insightId, reason: "revision_changed" },
      "Insight material preparation rejected",
    );

    throw new InsightPreparationRejectedError(
      "Insight changed; review the current evidence",
    );
  }

  logger.debug(
    { insightId: input.insightId, stage: "check_material_access" },
    "Checking insight material access",
  );

  const allowed = await service.allowedAssets(insight, access);
  if (!input.assets.length || input.assets.some((a) => !allowed.includes(a))) {
    logger.warn(
      { insightId: input.insightId, reason: "assets_unavailable" },
      "Insight material preparation rejected",
    );

    throw new InsightPreparationRejectedError("Preparation is not available");
  }

  const actor = memberEventSource(access.user.memberId);
  const resolvedResources: Array<{
    binding: InsightMaterialBinding;
    arguments: Record<string, unknown>;
  }> = [];

  for (const resourceBinding of input.materialBindings ?? []) {
    logger.debug(
      {
        insightId: insight._id,
        provider: resourceBinding.provider,
        asset: resourceBinding.asset,
        stage: "resolve_resource_binding",
      },
      "Checking selected resource for insight preparation",
    );

    try {
      const now = new Date();
      const preparation: InsightPreparation = {
        _id: "",
        organizationId: service.organizationId,
        insightId: insight._id,
        revision: insight.revision,
        memberId: access.user.memberId,
        asset: "email",
        status: "queued",
        brief: input.brief,
        materialBindings: input.materialBindings,
        createdAt: now,
        updatedAt: now,
      };

      const customerId =
        insight.target.type === "customer" ||
        insight.target.type === "appointment"
          ? insight.target.customerId
          : undefined;

      const current = await resolveMaterialBinding(
        { service, access, insight, preparation, customerId },
        resourceBinding,
      );

      if (!matchingBinding(resourceBinding, current.binding)) {
        logger.warn(
          {
            insightId: insight._id,
            asset: resourceBinding.asset,
            reason: "binding_changed",
          },
          "Insight material preparation rejected",
        );

        throw new InsightPreparationRejectedError(
          "The selected resource changed; prepare the email again",
        );
      }

      resolvedResources.push(current);

      logger.debug(
        { insightId: insight._id, asset: resourceBinding.asset },
        "Selected resource checked for insight preparation",
      );
    } catch (err) {
      logger.error(
        { err, insightId: insight._id, asset: resourceBinding.asset },
        "Selected resource validation failed for insight preparation",
      );

      throw err;
    }
  }

  const appResourceDefinitions = resolvedResources.some(({ binding }) =>
    binding.provider.startsWith("app:"),
  )
    ? await service.materialDefinitions(access, insight)
    : [];

  const resourceDefinitions = resolvedResources.flatMap(({ binding }) => {
    const core = templateResourceDefinitions.find(
      (definition) =>
        definition.provider === binding.provider &&
        definition.asset === binding.asset,
    );

    if (core) return [core];

    const material = appResourceDefinitions.find(
      (item) => item.asset === binding.asset,
    );

    if (!material?.bindingArgumentRoots?.length) return [];

    return [
      {
        provider: binding.provider,
        asset: binding.asset,
        roots: material.bindingArgumentRoots,
        permissions: material.permissions,
        label: material.label,
        examples: material.bindingExamples,
        instructions: material.bindingInstructions,
        requiredVariables: material.bindingRequiredVariables,
        privateVariables: material.bindingPrivateVariables,
      },
    ];
  });

  const agents = createAvoAgentToolDeps({
    services,
    user: access.user,
    actor,
    organizationId: service.organizationId,
    preparationOnly: true,
  });

  logger.debug(
    { insightId: insight._id, stage: "open_preparations" },
    "Opening insight material preparations",
  );

  const db = await getDbConnection();
  const collection = db.collection<InsightPreparation>(
    insightCollections.preparations,
  );

  logger.debug(
    { insightId: insight._id, stage: "load_configuration" },
    "Loading insight preparation configuration",
  );

  const general =
    await services.configurationService.getConfiguration("general");

  const selected = [...new Set(input.assets)].sort(
    (a, b) => Number(b === "page") - Number(a === "page"),
  );

  const briefHash = createHash("sha256")
    .update(input.brief)
    .digest("hex")
    .slice(0, 12);

  const campaignKey = insight._id;
  if (insight.detectorId === "seasonal") {
    logger.debug(
      { insightId: insight._id, stage: "save_campaign" },
      "Saving seasonal insight campaign selection",
    );

    await db
      .collection<{
        _id: string;
        organizationId: string;
        insightId: string;
        memberId: string;
        brief: string;
        assets: InsightAsset[];
        updatedAt: Date;
      }>(insightCollections.campaigns)
      .updateOne(
        { _id: campaignKey },
        {
          $set: {
            organizationId: service.organizationId,
            insightId: insight._id,
            memberId: access.user.memberId,
            brief: input.brief,
            assets: selected,
            updatedAt: new Date(),
          },
        },
        { upsert: true },
      );
  }

  const output: InsightPreparation[] = [];
  let destination = "";
  logger.debug(
    { insightId: insight._id, stage: "load_destination" },
    "Checking for an existing insight page destination",
  );

  const page = (await service.allowedAssets(insight, access)).includes("page")
    ? await collection.findOne(
        {
          organizationId: service.organizationId,
          insightId: insight._id,
          asset: "page",
          status: "ready",
          ownerBrief: input.brief,
          revision: insight.revision,
        },
        { sort: { createdAt: -1 } },
      )
    : null;

  if (page) {
    destination = `Proposed campaign destination: ${websiteUrl}/${String((page.result?.data?.settings as Record<string, unknown>)?.slug ?? "")}. It is a draft until the owner publishes it.`;
  }

  const prepareAsset = async (asset: InsightAsset): Promise<void> => {
    const startedAt = Date.now();
    logger.debug(
      { insightId: insight._id, asset, stage: "load_attempt" },
      "Loading insight material attempt",
    );

    const queued = expectedAttempts
      ? await collection
          .find({
            organizationId: service.organizationId,
            insightId: insight._id,
            revision: insight.revision,
            asset,
            _id: { $in: Object.keys(expectedAttempts) },
          })
          .toArray()
      : [];

    const expected = queued.find(
      (p) => p.attemptId === expectedAttempts?.[p._id],
    );

    if (expectedAttempts && !expected) {
      logger.debug(
        { insightId: insight._id, asset, reason: "attempt_not_found" },
        "Insight material skipped",
      );

      return;
    }

    const id =
      expected?._id ??
      insightId(
        service.organizationId,
        insight._id,
        `${insight.revision}:${asset}:${briefHash}`,
      );

    const existing = await collection.findOne({
      _id: id,
      organizationId: service.organizationId,
    });

    if (expectedAttempts && existing?.attemptId !== expectedAttempts[id]) {
      logger.debug(
        {
          insightId: insight._id,
          preparationId: id,
          asset,
          reason: "attempt_superseded",
        },
        "Insight material skipped",
      );

      return;
    }

    if (
      existing?.status === "preparing" &&
      !isInsightPreparationRunning(existing)
    ) {
      await collection.updateOne(
        { _id: id, status: "preparing", updatedAt: existing.updatedAt },
        {
          $set: {
            status: "failed",
            error: "Preparation was interrupted. Retry this material.",
          },
        },
      );

      logger.warn(
        {
          insightId: insight._id,
          preparationId: id,
          asset,
          reason: "stale_attempt",
        },
        "Insight material preparation interrupted",
      );

      existing.status = "failed";
    }

    if (
      existing &&
      existing.status !== "failed" &&
      existing.status !== "queued"
    ) {
      logger.debug(
        {
          insightId: insight._id,
          preparationId: id,
          asset,
          status: existing.status,
        },
        "Existing insight material retained",
      );

      output.push(existing);
      return;
    }

    const now = new Date();
    const brief = [
      `Prepare ${asset} for ${general.name}. Language: ${access.user.language}. Business timezone: ${general.timeZone}.`,
      `Opportunity: ${insight.detectorId}. Verified facts: ${JSON.stringify(
        asset === "email"
          ? insightEmailFacts(insight)
          : asset === "social"
            ? socialCaptionFacts(
                insightFactValues(insight.facts),
                access.user.language,
                general.timeZone,
              )
            : insightFactValues(insight.facts),
      )}.`,
      "Use the real business context and catalog. Do not invent prices, discounts, availability, opening hours, or claims. Create reviewable content only. Do not publish or send.",
      asset === "email" &&
      (insight.target?.type === "customer" ||
        insight.target?.type === "appointment")
        ? "This email must also work as a reusable template. Use the provided Mustache placeholders verbatim for recipient and appointment details in both subject and body; include {{customer.name}} in the body. Never write a customer's name, visit count, dates, amounts, or other recipient-specific values as literal text. Omit details with no supported placeholder. Do not invent placeholder paths."
        : "",
      input.brief
        ? `Owner's brief: ${input.brief}`
        : resolvedResources.length
          ? ""
          : "No promotional resource has been approved.",
      ...(asset === "email"
        ? resourceDefinitions.map((definition) => definition.instructions ?? "")
        : []),
      destination,
      asset === "banner"
        ? "Create a compact website announcement section only, for the owner to review and place on their site."
        : "",
      asset === "email" && insight.detectorId === "unpaid"
        ? "This is a transactional outstanding-balance reminder, not a promotion."
        : "",
      asset === "email" && insight.detectorId === "first-visit"
        ? "The customer has already completed their first visit. Thank them for visiting and follow up on their experience. Do not write as if their first visit is still ahead."
        : "",
      asset === "email" &&
      insight.target?.type === "customer" &&
      insight.target.giftCardId
        ? "This is a gift-card balance reminder. Include both {{giftCard.code}} and {{giftCard.amountLeftFormatted}} in the email body. For an expiry date, use {{#giftCard.expiresAt}}{{giftCard.expiresAt.date}}{{/giftCard.expiresAt}} so templates also work for cards without an expiry."
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    const preparation: InsightPreparation = {
      _id: id,
      organizationId: service.organizationId,
      insightId: insight._id,
      revision: insight.revision,
      memberId: access.user.memberId,
      asset,
      brief,
      ownerBrief: input.brief,
      ...(asset === "email" && input.materialBindings?.length
        ? { materialBindings: input.materialBindings }
        : {}),
      attemptId: existing?.attemptId ?? randomUUID(),
      status: "preparing",
      createdAt: now,
      updatedAt: now,
    };

    if (existing) {
      logger.debug(
        {
          insightId: insight._id,
          preparationId: id,
          asset,
          stage: "claim_attempt",
        },
        "Claiming insight material attempt",
      );

      const claimed = await collection.updateOne(
        {
          _id: id,
          attemptId: existing.attemptId,
          status: { $in: ["failed", "queued"] },
        },
        {
          $set: {
            status: "preparing",
            updatedAt: now,
            attemptId: preparation.attemptId,
          },
        },
      );

      if (!claimed.modifiedCount) {
        logger.debug(
          { insightId: insight._id, preparationId: id, asset },
          "Concurrent insight material already claimed",
        );

        output.push((await collection.findOne({ _id: id }))!);
        return;
      }
    } else {
      try {
        logger.debug(
          {
            insightId: insight._id,
            preparationId: id,
            asset,
            stage: "insert_attempt",
          },
          "Creating insight material attempt",
        );

        await collection.insertOne(preparation);
      } catch (error) {
        if ((error as { code?: number }).code !== 11000) {
          logger.error(
            { err: error, insightId: insight._id, preparationId: id, asset },
            "Insight material claim failed",
          );

          throw error;
        }

        logger.debug(
          { insightId: insight._id, preparationId: id, asset },
          "Concurrent insight material already inserted",
        );

        output.push((await collection.findOne({ _id: id }))!);
        return;
      }
    }

    logger.debug(
      { insightId: insight._id, preparationId: id, asset },
      "Insight material preparation started",
    );

    try {
      if (asset === "social") {
        const model = resolveModelForTask("copywriting");
        logger.debug(
          {
            insightId: insight._id,
            preparationId: id,
            asset,
            stage: "generate_social",
            provider: model.provider,
            model: model.model,
          },
          "Generating insight social copy",
        );

        const result = await getAIProvider(model.provider).generate({
          task: "copywriting",
          model: model.model,
          messages: [
            {
              role: "system",
              content: socialCaptionPrompt(insight.detectorId),
            },
            { role: "user", content: brief },
          ],
          maxOutputTokens: 1500,
          abortSignal: signal,
        });

        logger.debug(
          {
            insightId: insight._id,
            preparationId: id,
            asset,
            stage: "track_usage",
          },
          "Recording insight social generation usage",
        );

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
          operationType: "social",
        });

        preparation.result = {
          summary: result.text,
          data: { text: result.text },
        };
      } else {
        logger.debug(
          {
            insightId: insight._id,
            preparationId: id,
            asset,
            stage: "discover_providers",
          },
          "Loading insight material providers",
        );

        const installed = await services.connectedAppsService.getAppsByScope(
          "avo-insight-material-provider",
        );

        let app: (typeof apps)[number] | undefined;
        let result: InsightMaterialPreparationResult | undefined;
        const bindingLinkRoots = new Set<string>();
        for (const candidate of installed) {
          if (
            candidate.status !== "connected" ||
            !access.accessibleAppIds.has(candidate._id)
          ) {
            logger.debug(
              {
                insightId: insight._id,
                asset,
                appId: candidate._id,
                reason: "app_unavailable",
              },
              "Insight material provider skipped",
            );

            continue;
          }

          logger.debug(
            {
              insightId: insight._id,
              preparationId: id,
              asset,
              appId: candidate._id,
              stage: "load_provider",
            },
            "Loading insight material provider",
          );

          const { service: provider } =
            await services.connectedAppsService.getAppService<IAvoInsightMaterialProvider>(
              candidate._id,
            );

          const definitions =
            provider.getInsightMaterialAssetsForInsight?.(candidate, insight) ??
            provider.getInsightMaterialAssets(candidate);

          const destinationAssets = definitions.map(
            (material) => material.asset,
          );

          const allowed = await service.allowedAssets(insight, access);
          const existingDestination =
            asset === "email" && provider.resolveInsightMaterialBinding
              ? await collection.findOne(
                  {
                    organizationId: service.organizationId,
                    insightId: insight._id,
                    revision: insight.revision,
                    status: "ready",
                    asset: {
                      $in: destinationAssets.filter((item) =>
                        allowed.includes(item),
                      ),
                    },
                    "result.id": { $exists: true, $nin: [null, ""] },
                  },
                  { projection: { _id: 1, asset: 1 } },
                )
              : null;

          if (
            asset === "email" &&
            provider.resolveInsightMaterialBinding &&
            (definitions.some((material) =>
              selected.includes(material.asset),
            ) ||
              existingDestination)
          ) {
            logger.debug(
              { insightId: insight._id, appId: candidate._id },
              "Found destination-capable insight material",
            );

            for (const material of definitions) {
              if (
                material.bindingLinkRoot &&
                allowed.includes(material.asset) &&
                (selected.includes(material.asset) ||
                  existingDestination?.asset === material.asset)
              ) {
                bindingLinkRoots.add(material.bindingLinkRoot);
              }
            }
          }

          if (!definitions.some((material) => material.asset === asset)) {
            logger.debug(
              {
                insightId: insight._id,
                asset,
                appId: candidate._id,
                reason: "asset_unsupported",
              },
              "Insight material provider skipped",
            );

            continue;
          }

          app = apps.find((a) => a._id === candidate._id);
          logger.debug(
            {
              insightId: insight._id,
              preparationId: id,
              asset,
              appId: candidate._id,
              stage: "prepare_app_material",
            },
            "Preparing insight material with app provider",
          );

          result = await provider.prepareInsightMaterial(
            candidate,
            { asset, brief, websiteUrl, insight },
            {
              signal,
              language: access.user.language,
              userId: access.user.id,
              memberId: access.user.memberId,
            },
          );

          break;
        }

        if (!result && !["email", "page", "banner"].includes(asset)) {
          logger.warn(
            {
              insightId: insight._id,
              preparationId: id,
              asset,
              reason: "provider_unavailable",
            },
            "Insight material preparation rejected",
          );

          throw new Error("Required content app is unavailable");
        }

        if (!result) {
          const directCustomerMessage =
            asset === "email" &&
            insight.materials?.email?.preferredAction === "send-to-target" &&
            (insight.target?.type === "customer" ||
              insight.target?.type === "appointment");

          const agentInput = {
            agentId: asset === "email" ? "platform:email" : "platform:page",
            brief:
              directCustomerMessage && bindingLinkRoots.size
                ? `${brief}\nA customer-facing link may be created after review. Include a natural call to action and a Button in the appropriate place using this app-provided template variable as its URL: {{${[...bindingLinkRoots][0]}}}. Wrap the button in a ConditionalContainer whose condition is ${[...bindingLinkRoots][0]} so it is hidden when unavailable. Do not invent a link.`
                : brief,
            input: {
              prepareOnly: true,
              persist: false,
              directCustomerMessage,
              reusableCustomerMessage: directCustomerMessage,
              templateResourceExamples:
                asset === "email"
                  ? Object.assign(
                      {},
                      ...resourceDefinitions.map(
                        (definition) => definition.examples ?? {},
                      ),
                    )
                  : {},
              giftCardMessage:
                asset === "email" &&
                insight.target?.type === "customer" &&
                !!insight.target.giftCardId,
              bindingLinkRoot: directCustomerMessage
                ? [...bindingLinkRoots][0]
                : undefined,
            },
            language: access.user.language,
            signal,
          };

          logger.debug(
            {
              insightId: insight._id,
              preparationId: id,
              asset,
              agentId: agentInput.agentId,
              stage: "run_builder",
            },
            "Running insight material builder",
          );

          result = await agents.runAgent(agentInput);
          if (
            asset === "email" &&
            result.status === "error" &&
            !signal?.aborted
          ) {
            logger.warn(
              { insightId: insight._id, preparationId: id },
              "Retrying failed insight email generation",
            );

            result = await agents.runAgent({
              ...agentInput,
              brief: `${agentInput.brief}\nCreate a complete email body and subject using the builder's document and settings proposal tools. Keep the layout simple and use only verified facts.`,
            });
          }
        }

        if (result.status !== "completed") {
          throw new Error(
            result.status === "error"
              ? result.message
              : "Builder needs more details; update your brief and retry",
          );
        }

        if (
          asset === "email" &&
          insight.materials?.email?.preferredAction === "send-to-target" &&
          !JSON.stringify(result.data?.content ?? "").includes(
            "{{customer.name}}",
          )
        ) {
          throw new Error(
            "The email needs a reusable customer name placeholder; retry preparation",
          );
        }

        if (asset === "email" && resolvedResources.length) {
          const body = JSON.stringify(result.data?.content ?? "");
          const copy = insightEmailCopy({
            body: result.data?.content,
            subject: (
              result.data?.settings as Record<string, unknown> | undefined
            )?.subject,
          }).replace(/\{\{[\s\S]*?\}\}/g, "");

          for (const resource of resolvedResources) {
            const definition = resourceDefinitions.find(
              (item) =>
                item.provider === resource.binding.provider &&
                item.asset === resource.binding.asset,
            );

            if (!definition) continue;

            const getPath = (value: unknown, path: string): unknown =>
              path
                .split(".")
                .reduce<unknown>(
                  (item, key) =>
                    item && typeof item === "object"
                      ? (item as Record<string, unknown>)[key]
                      : undefined,
                  value,
                );

            const literals = (definition.privateVariables ?? [])
              .flatMap((path) => [
                getPath(resource.arguments, path),
                getPath(definition.examples, path),
              ])
              .filter(
                (value): value is string =>
                  typeof value === "string" && !!value,
              );

            if (
              (definition.requiredVariables ?? []).some(
                (path) => !body.includes(`{{${path}}}`),
              ) ||
              literals.some((value) =>
                containsLiteralTemplateValue(copy, value),
              ) ||
              (resource.binding.resourceId.length >= 16 &&
                copy.includes(resource.binding.resourceId)) ||
              (resource.binding.revision.length >= 16 &&
                copy.includes(resource.binding.revision))
            ) {
              throw new Error(
                "The email needs reusable resource variables; retry preparation",
              );
            }
          }
        }

        if (
          asset === "email" &&
          insight.target?.type === "customer" &&
          insight.target.giftCardId
        ) {
          const content = JSON.stringify(result.data?.content ?? "");
          if (
            !content.includes("{{giftCard.code}}") ||
            !content.includes("{{giftCard.amountLeftFormatted}}")
          ) {
            throw new Error(
              "The gift card email needs code and remaining balance placeholders; retry preparation",
            );
          }
        }

        preparation.result = {
          summary: result.summary ?? result.title,
          presentation: result.presentation,
          data: { ...result.data, ...(app ? { appId: app._id } : {}) },
        };

        if (asset === "page") {
          const settings = {
            ...((result.data?.settings as Record<string, unknown>) ?? {}),
            slug: `seasonal-${id.slice(0, 12)}`,
          };

          preparation.result.data = { ...preparation.result.data, settings };
          destination = `Proposed destination: ${websiteUrl}/${settings.slug}. This page is unpublished; review the destination before publishing other materials.`;
        }
      }

      preparation.status = "ready";
    } catch (error) {
      const infrastructure = isInsightPreparationInfrastructureError(error);
      logger.error(
        {
          insightId: insight._id,
          preparationId: id,
          asset,
          infrastructure,
          err: error,
          errorName: error instanceof Error ? error.name : "UnknownError",
          durationMs: Date.now() - startedAt,
        },
        "Insight material preparation failed",
      );

      if (infrastructure) throw error;

      preparation.status = "failed";
      preparation.error =
        error instanceof Error ? error.message : "Preparation failed";
    }

    preparation.updatedAt = new Date();
    logger.debug(
      {
        insightId: insight._id,
        preparationId: id,
        asset,
        status: preparation.status,
        stage: "persist_result",
      },
      "Saving insight material result",
    );

    await collection.updateOne(
      {
        _id: id,
        organizationId: service.organizationId,
        attemptId: preparation.attemptId,
      },
      {
        $set: {
          status: preparation.status,
          result: preparation.result,
          error: preparation.error,
          updatedAt: preparation.updatedAt,
        },
      },
    );

    logger.debug(
      {
        insightId: insight._id,
        preparationId: id,
        asset,
        status: preparation.status,
        durationMs: Date.now() - startedAt,
      },
      "Insight material preparation finished",
    );

    output.push(preparation);
  };

  if (selected.includes("page")) {
    await prepareAsset("page");
  }

  const remaining = selected.filter((asset) => asset !== "page");
  let next = 0;
  const outcomes = await Promise.allSettled(
    Array.from({ length: Math.min(2, remaining.length) }, async () => {
      while (next < remaining.length) {
        const asset = remaining[next++]!;
        await prepareAsset(asset);
      }
    }),
  );

  const failure = outcomes.find((outcome) => outcome.status === "rejected");
  if (failure?.status === "rejected") throw failure.reason;

  output.sort((a, b) => selected.indexOf(a.asset) - selected.indexOf(b.asset));

  logger.debug(
    {
      event: "function.return",
      insightId: insight._id,
      preparedCount: output.length,
    },
    "Insight materials processed",
  );

  return output;
}
