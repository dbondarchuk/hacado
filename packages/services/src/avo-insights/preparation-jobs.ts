import { getLoggerFactory } from "@hacado/logger";
import type {
  InsightAccess,
  InsightAsset,
  InsightMaterialReference,
  InsightPreparation,
  InsightPreparationJob,
} from "@hacado/types/avo-insights";
import {
  INSIGHT_PREPARATION_STALE_MS,
  isInsightPreparationRunning,
} from "@hacado/types/avo-insights";
import {
  AVO_INSIGHT_MATERIALS_PREPARED_EVENT_TYPE,
  memberEventSource,
} from "@hacado/types/events";
import type {
  IAvoInsightsService,
  IServicesContainer,
} from "@hacado/types/services";
import { createHash, randomUUID } from "node:crypto";
import { getDbConnection } from "../database";
import { InsightPreparationRejectedError } from "./errors";
import { captureMaterialBindings } from "./material-bindings";
import { insightCollections, insightId } from "./service";

export async function notifyInsightPreparationOutcome(
  services: IServicesContainer,
  jobId: string,
  organizationId: string,
) {
  const db = await getDbConnection();
  const jobs = db.collection<InsightPreparationJob>(
    insightCollections.preparationJobs,
  );

  const logger = getLoggerFactory(
    "AvoInsightsPreparation",
    organizationId,
  )("notifyOutcome");

  const job = await jobs.findOne({ _id: jobId, organizationId });
  if (!job || job.notifiedAt || !["ready", "failed"].includes(job.status)) {
    logger.debug(
      {
        jobId,
        reason: !job
          ? "job_not_found"
          : job.notifiedAt
            ? "already_notified"
            : "job_incomplete",
        status: job?.status,
      },
      "Insight preparation notification skipped",
    );

    return;
  }

  const results = (
    await db
      .collection<InsightPreparation>(insightCollections.preparations)
      .find({ _id: { $in: job.preparationIds }, organizationId })
      .toArray()
  ).filter((p) => p.attemptId === job.attemptIds[p._id]);

  if (!results.length) {
    logger.warn(
      { jobId, insightId: job.insightId, reason: "no_current_results" },
      "Insight preparation notification skipped",
    );

    return;
  }

  await services.eventService.emit(
    AVO_INSIGHT_MATERIALS_PREPARED_EVENT_TYPE,
    {
      insightId: job.insightId,
      memberId: job.user.memberId,
      jobId: job._id,
      readyCount: results.filter((p) => p.status === "ready").length,
      failedCount: results.filter((p) => p.status === "failed").length,
    },
    memberEventSource(job.user.memberId),
  );

  await jobs.updateOne({ _id: job._id }, { $set: { notifiedAt: new Date() } });
  logger.debug(
    {
      jobId,
      insightId: job.insightId,
      readyCount: results.filter((p) => p.status === "ready").length,
      failedCount: results.filter((p) => p.status === "failed").length,
    },
    "Insight preparation outcome published",
  );
}

export type QueueInsightPreparationInput = {
  insightId: string;
  revision: string;
  assets: InsightAsset[];
  brief: string;
  rememberSelection?: boolean;
  regenerate?: boolean;
  materialReferences?: InsightMaterialReference[];
  selectionAssets?: InsightAsset[];
};

export async function queueInsightPreparation(
  service: IAvoInsightsService,
  access: InsightAccess,
  input: QueueInsightPreparationInput,
): Promise<InsightPreparation[]> {
  const logger = getLoggerFactory(
    "AvoInsightsPreparation",
    service.organizationId,
  )("queue");

  logger.debug(
    {
      event: "function.enter",
      insightId: input.insightId,
      assetCount: input.assets.length,
      regenerate: !!input.regenerate,
    },
    "Insight preparation requested",
  );

  logger.debug(
    { insightId: input.insightId, stage: "revalidate_insight" },
    "Revalidating insight for preparation",
  );

  const insight = await service.get(input.insightId, access, true);
  if (insight.revision !== input.revision) {
    logger.warn(
      { insightId: input.insightId, reason: "revision_changed" },
      "Insight preparation rejected",
    );

    throw new Error("Insight changed; review the current evidence");
  }

  logger.debug(
    { insightId: insight._id, stage: "load_material_permissions" },
    "Loading allowed insight materials",
  );

  const allowed = await service.allowedAssets(insight, access);
  const materials = await service.materialDefinitions(access, insight);
  if (
    !input.assets.length ||
    input.assets.some((asset) => !allowed.includes(asset))
  ) {
    logger.warn(
      { insightId: input.insightId, reason: "assets_unavailable" },
      "Insight preparation rejected",
    );

    throw new Error("Preparation is not available");
  }

  if (input.assets.includes("discount")) {
    logger.warn(
      { insightId: insight._id, reason: "discount_requires_selection" },
      "Insight preparation rejected",
    );

    throw new Error(
      "Select or create the discount before preparing other materials",
    );
  }

  const selectionAssets = input.selectionAssets ?? [
    ...new Set([
      ...input.assets,
      ...(input.materialReferences ?? []).map(
        (ref) => ref.asset as InsightAsset,
      ),
    ]),
  ];

  if (
    selectionAssets.some((asset) => !allowed.includes(asset)) ||
    (input.materialReferences ?? []).some(
      (ref) => !selectionAssets.includes(ref.asset as InsightAsset),
    )
  ) {
    logger.warn(
      { insightId: insight._id, reason: "selection_assets_unavailable" },
      "Insight preparation rejected",
    );

    throw new Error("Preparation is not available");
  }

  const now = new Date();
  const bindingPreparation: InsightPreparation = {
    _id: "",
    organizationId: service.organizationId,
    insightId: insight._id,
    revision: insight.revision,
    memberId: access.user.memberId,
    asset: "email",
    status: "queued",
    brief: input.brief,
    createdAt: now,
    updatedAt: now,
  };

  const bindings = await captureMaterialBindings(
    {
      service,
      access,
      insight,
      preparation: bindingPreparation,
      customerId:
        input.assets.includes("email") &&
        (insight.target?.type === "customer" ||
          insight.target?.type === "appointment")
          ? insight.target.customerId
          : undefined,
    },
    input.materialReferences ?? [],
  );

  const bindingsKey = bindings.length
    ? createHash("sha256").update(JSON.stringify(bindings)).digest("hex")
    : undefined;

  if (input.rememberSelection !== false) {
    await service.rememberMaterialSelection(
      insight._id,
      access,
      selectionAssets,
      input.brief,
      input.materialReferences,
    );
  }

  const db = await getDbConnection();
  const preparations = db.collection<InsightPreparation>(
    insightCollections.preparations,
  );

  const output: InsightPreparation[] = [];
  const created: InsightPreparation[] = [];
  const briefHash = createHash("sha256")
    .update(input.brief + (bindingsKey ?? ""))
    .digest("hex")
    .slice(0, 12);

  for (const asset of [...new Set(input.assets)]) {
    // Reuse matching drafts; a changed brief creates a new version.
    logger.debug(
      { insightId: insight._id, asset, stage: "load_previous" },
      "Loading previous insight preparations",
    );

    const scope = {
      organizationId: service.organizationId,
      insightId: insight._id,
      revision: insight.revision,
      asset,
      ...(asset === "email"
        ? { materialBindingsKey: bindingsKey ?? { $exists: false } }
        : {}),
    };

    const newest = { createdAt: -1 as const, updatedAt: -1 as const };
    const [runningRows, readyRows] = await Promise.all([
      preparations
        .find({
          ...scope,
          status: { $in: ["queued", "preparing"] },
          updatedAt: {
            $gt: new Date(Date.now() - INSIGHT_PREPARATION_STALE_MS),
          },
        })
        .sort(newest)
        .limit(1)
        .toArray(),
      preparations
        .find({
          ...scope,
          status: "ready",
          ...(!input.regenerate
            ? {
                $expr: {
                  $eq: [
                    { $ifNull: ["$ownerBrief", "$brief"] },
                    { $literal: input.brief },
                  ],
                },
              }
            : {}),
        })
        .sort(newest)
        .limit(1)
        .toArray(),
    ]);

    const reusable =
      runningRows[0] ?? (!input.regenerate ? readyRows[0] : undefined);

    if (reusable) {
      logger.debug(
        {
          insightId: insight._id,
          asset,
          preparationId: reusable._id,
          status: reusable.status,
        },
        "Insight preparation reused",
      );

      output.push(reusable);
      continue;
    }

    // Anchor regeneration to the latest completed version so concurrent clicks
    // claim the same next version while preserving all previous results.
    const generation = input.regenerate
      ? ":regenerate:" + (readyRows[0]?._id ?? "initial")
      : "";

    const id = insightId(
      service.organizationId,
      insight._id,
      `${insight.revision}:${asset}:${briefHash}${generation}`,
    );

    logger.debug(
      {
        insightId: insight._id,
        asset,
        preparationId: id,
        stage: "load_attempt",
      },
      "Loading insight preparation attempt",
    );

    const existing = await preparations.findOne({
      _id: id,
      organizationId: service.organizationId,
    });

    if (existing && existing.status !== "failed") {
      if (
        !["queued", "preparing"].includes(existing.status) ||
        isInsightPreparationRunning(existing)
      ) {
        logger.debug(
          {
            insightId: insight._id,
            asset,
            preparationId: id,
            status: existing.status,
          },
          "Existing insight preparation retained",
        );

        output.push(existing);
        continue;
      }
    }

    const now = new Date();
    const record: InsightPreparation = {
      _id: id,
      organizationId: service.organizationId,
      insightId: insight._id,
      revision: insight.revision,
      memberId: access.user.memberId,
      asset,
      material: materials.find((material) => material.asset === asset),
      brief: input.brief,
      ownerBrief: input.brief,
      ...(asset === "email" && bindings.length
        ? { materialBindings: bindings, materialBindingsKey: bindingsKey }
        : {}),
      attemptId: randomUUID(),
      status: "queued",
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    if (existing) {
      logger.debug(
        {
          insightId: insight._id,
          asset,
          preparationId: id,
          stage: "claim_existing",
        },
        "Claiming existing insight preparation",
      );

      const { _id: _recordId, ...values } = record;
      const claim = await preparations.updateOne(
        { _id: id, status: existing.status, updatedAt: existing.updatedAt },
        { $set: values, $unset: { error: "", result: "" } },
      );

      if (!claim.modifiedCount) {
        logger.debug(
          { insightId: insight._id, asset, preparationId: id },
          "Concurrent insight preparation claimed",
        );

        output.push((await preparations.findOne({ _id: id }))!);
        continue;
      }
    } else {
      try {
        logger.debug(
          {
            insightId: insight._id,
            asset,
            preparationId: id,
            stage: "insert_attempt",
          },
          "Inserting insight preparation",
        );

        await preparations.insertOne(record);
      } catch (error) {
        if ((error as { code?: number }).code !== 11000) {
          logger.error(
            { err: error, insightId: insight._id, asset, preparationId: id },
            "Insight preparation claim failed",
          );

          throw error;
        }

        logger.debug(
          { insightId: insight._id, asset, preparationId: id },
          "Concurrent insight preparation inserted",
        );

        output.push((await preparations.findOne({ _id: id }))!);
        continue;
      }
    }

    created.push(record);
    output.push(record);
  }

  if (!created.length) {
    logger.debug(
      {
        event: "function.return",
        insightId: insight._id,
        reusedCount: output.length,
      },
      "Insight preparations reused",
    );

    return output;
  }

  const job: InsightPreparationJob = {
    _id: randomUUID(),
    organizationId: service.organizationId,
    user: access.user,
    insightId: insight._id,
    revision: insight.revision,
    assets: created.map((p) => p.asset),
    brief: input.brief,
    materialBindings: created.some((p) => p.asset === "email") ? bindings : [],
    preparationIds: created.map((p) => p._id),
    attemptIds: Object.fromEntries(created.map((p) => [p._id, p.attemptId!])),
    status: "queued",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  try {
    logger.debug(
      { insightId: insight._id, jobId: job._id, stage: "persist_job" },
      "Persisting insight preparation job",
    );

    await db
      .collection<InsightPreparationJob>(insightCollections.preparationJobs)
      .insertOne(job);

    logger.debug(
      { insightId: insight._id, jobId: job._id, stage: "enqueue_job" },
      "Enqueueing insight preparation job",
    );

    await service.services.avoWorkerService.prepareInsightMaterials(job._id);
  } catch (error) {
    logger.error(
      {
        err: error,
        insightId: insight._id,
        jobId: job._id,
        preparationCount: created.length,
      },
      "Unable to queue insight preparation",
    );

    for (const record of created) {
      await preparations.updateOne(
        { _id: record._id, attemptId: record.attemptId, status: "queued" },
        {
          $set: {
            status: "failed",
            error: "Unable to queue preparation. Please retry.",
            updatedAt: new Date(),
          },
        },
      );
    }

    await db
      .collection<InsightPreparationJob>(insightCollections.preparationJobs)
      .updateOne(
        { _id: job._id },
        { $set: { status: "failed", updatedAt: new Date() } },
      );

    throw error;
  }

  await service.services.dashboardNotificationsService
    .publishNotification({
      type: "avo-insights-changed",
      audience: {
        memberIds: [access.user.memberId],
        requiredPermissions: [{ resource: "settings", action: "update" }],
      },
    })
    .catch((error) =>
      logger.warn(
        { err: error, insightId: insight._id, jobId: job._id },
        "Insight preparation dashboard notification failed",
      ),
    );

  logger.debug(
    {
      event: "function.return",
      insightId: insight._id,
      jobId: job._id,
      preparationCount: created.length,
      reusedCount: output.length - created.length,
    },
    "Insight preparation queued",
  );

  return output;
}

/** Durable material execution. BullMQ owns retries; attempt IDs isolate user retries. */
export async function processInsightPreparationJob(
  organizationId: string,
  services: IServicesContainer,
  jobId: string,
  prepare: (job: InsightPreparationJob) => Promise<void>,
  options: { finalAttempt?: boolean } = {},
) {
  const logger = getLoggerFactory(
    "AvoInsightsPreparation",
    organizationId,
  )("processJob");

  const startedAt = Date.now();
  logger.debug(
    { event: "function.enter", jobId, finalAttempt: !!options.finalAttempt },
    "Insight preparation job started",
  );

  const db = await getDbConnection();
  const jobs = db.collection<InsightPreparationJob>(
    insightCollections.preparationJobs,
  );

  logger.debug({ jobId, stage: "load_job" }, "Loading insight preparation job");
  const job = await jobs.findOne({ _id: jobId, organizationId });
  if (!job) {
    logger.warn({ jobId }, "Insight preparation job not found");
    throw new Error("Preparation job not found for organization");
  }

  if (["ready", "failed"].includes(job.status)) {
    logger.debug(
      {
        event: "function.return",
        jobId,
        insightId: job.insightId,
        status: job.status,
      },
      "Insight preparation job already completed",
    );

    await notifyInsightPreparationOutcome(services, jobId, organizationId);
    return;
  }

  // BullMQ exclusively owns execution and stalled-job recovery for this job ID.
  logger.debug(
    { jobId, insightId: job.insightId, stage: "mark_preparing" },
    "Marking insight preparation job running",
  );

  await jobs.updateOne(
    { _id: jobId, organizationId },
    { $set: { status: "preparing", updatedAt: new Date() } },
  );

  const preparations = db.collection<InsightPreparation>(
    insightCollections.preparations,
  );

  const heartbeat = setInterval(() => {
    void Promise.all([
      jobs.updateOne(
        { _id: jobId, organizationId, status: "preparing" },
        { $set: { updatedAt: new Date() } },
      ),
      ...job.preparationIds.map((id) =>
        preparations.updateOne(
          {
            _id: id,
            organizationId,
            attemptId: job.attemptIds[id],
            status: "preparing",
          },
          { $set: { updatedAt: new Date() } },
        ),
      ),
    ]).catch((error) =>
      logger.error(
        { err: error, jobId, insightId: job.insightId },
        "Insight preparation heartbeat failed",
      ),
    );
  }, 15000);

  let finalInfrastructureFailure: { error: unknown } | undefined;
  try {
    // Recovery after a worker crash can resume its own unfinished material attempts.
    for (const id of job.preparationIds) {
      await preparations.updateOne(
        {
          _id: id,
          organizationId,
          attemptId: job.attemptIds[id],
          status: "preparing",
        },
        { $set: { status: "queued", updatedAt: new Date() } },
      );
    }

    try {
      logger.debug(
        { jobId, insightId: job.insightId, stage: "prepare_materials" },
        "Running insight material preparation",
      );

      await prepare(job);
    } catch (error) {
      const rejected = error instanceof InsightPreparationRejectedError;
      if (rejected) {
        logger.warn(
          { jobId, insightId: job.insightId, reason: "preparation_rejected" },
          "Insight preparation rejected",
        );
      } else {
        logger.error(
          {
            err: error,
            jobId,
            insightId: job.insightId,
            finalAttempt: !!options.finalAttempt,
          },
          "Insight preparation attempt failed",
        );
      }

      if (!rejected && !options.finalAttempt) {
        await jobs.updateOne(
          { _id: jobId, organizationId },
          { $set: { status: "queued", updatedAt: new Date() } },
        );

        throw error;
      }

      if (!rejected) finalInfrastructureFailure = { error };
      const message =
        error instanceof Error ? error.message : "Preparation failed";

      for (const id of job.preparationIds) {
        await preparations.updateOne(
          {
            _id: id,
            organizationId,
            attemptId: job.attemptIds[id],
            status: { $in: ["queued", "preparing"] },
          },
          { $set: { status: "failed", error: message, updatedAt: new Date() } },
        );
      }
    }

    logger.debug(
      { jobId, insightId: job.insightId, stage: "load_results" },
      "Loading insight preparation results",
    );

    const results = (
      await preparations
        .find({ _id: { $in: job.preparationIds }, organizationId })
        .toArray()
    ).filter((p) => p.attemptId === job.attemptIds[p._id]);

    if (results.some((p) => ["queued", "preparing"].includes(p.status))) {
      logger.error(
        {
          jobId,
          insightId: job.insightId,
          unfinishedCount: results.filter((p) =>
            ["queued", "preparing"].includes(p.status),
          ).length,
        },
        "Insight preparation has unfinished materials",
      );

      throw new Error("Preparation has unfinished materials");
    }

    logger.debug(
      { jobId, insightId: job.insightId, stage: "save_result" },
      "Persisting insight preparation job result",
    );

    await jobs.updateOne(
      { _id: jobId, organizationId },
      {
        $set: {
          status: results.some((p) => p.status === "failed")
            ? "failed"
            : "ready",
          updatedAt: new Date(),
        },
      },
    );

    logger.debug(
      {
        jobId,
        insightId: job.insightId,
        readyCount: results.filter((p) => p.status === "ready").length,
        failedCount: results.filter((p) => p.status === "failed").length,
        durationMs: Date.now() - startedAt,
      },
      "Insight preparation job finished",
    );
  } finally {
    clearInterval(heartbeat);
  }

  await notifyInsightPreparationOutcome(services, jobId, organizationId);
  if (finalInfrastructureFailure) throw finalInfrastructureFailure.error;
}
