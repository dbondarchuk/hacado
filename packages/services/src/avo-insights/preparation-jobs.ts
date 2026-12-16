import type {
  InsightAccess,
  InsightAsset,
  InsightPreparation,
  InsightPreparationJob,
} from "@hacado/types/avo-insights";
import { isInsightPreparationRunning } from "@hacado/types/avo-insights";
import {
  AVO_INSIGHT_MATERIALS_PREPARED_EVENT_TYPE,
  memberEventSource,
} from "@hacado/types/events";
import type { IServicesContainer } from "@hacado/types/services";
import { createHash, randomUUID } from "node:crypto";
import { getDbConnection } from "../database";
import { InsightPreparationRejectedError } from "./errors";
import { AvoInsightsService, insightCollections, insightId } from "./service";

export async function notifyInsightPreparationOutcome(
  services: IServicesContainer,
  jobId: string,
  organizationId: string,
) {
  const db = await getDbConnection();
  const jobs = db.collection<InsightPreparationJob>(
    insightCollections.preparationJobs,
  );

  const job = await jobs.findOne({ _id: jobId, organizationId });
  if (!job || job.notifiedAt || !["ready", "failed"].includes(job.status))
    return;

  const results = (
    await db
      .collection<InsightPreparation>(insightCollections.preparations)
      .find({ _id: { $in: job.preparationIds }, organizationId })
      .toArray()
  ).filter((p) => p.attemptId === job.attemptIds[p._id]);

  if (!results.length) return;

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
}

export async function queueInsightPreparation(
  service: AvoInsightsService,
  access: InsightAccess,
  input: {
    insightId: string;
    revision: string;
    assets: InsightAsset[];
    brief: string;
    rememberSelection?: boolean;
    regenerate?: boolean;
  },
) {
  const insight = await service.get(input.insightId, access, true);
  if (insight.revision !== input.revision)
    throw new Error("Insight changed; review the current evidence");

  const allowed = await service.allowedAssets(insight, access);
  const materials = await service.materialDefinitions(access);
  if (
    !input.assets.length ||
    input.assets.some((asset) => !allowed.includes(asset))
  )
    throw new Error("Preparation is not available");

  if (input.rememberSelection !== false)
    await service.rememberMaterialSelection(
      insight._id,
      access,
      input.assets,
      input.brief,
    );

  const db = await getDbConnection();
  const preparations = db.collection<InsightPreparation>(
    insightCollections.preparations,
  );

  const output: InsightPreparation[] = [];
  const created: InsightPreparation[] = [];
  const briefHash = createHash("sha256")
    .update(input.brief)
    .digest("hex")
    .slice(0, 12);

  for (const asset of [...new Set(input.assets)]) {
    // Reuse matching drafts; a changed brief creates a new version.
    const previous = await preparations
      .find({
        organizationId: service.organizationId,
        insightId: insight._id,
        revision: insight.revision,
        asset,
      })
      .toArray();

    previous.sort(
      (a, b) => +b.createdAt - +a.createdAt || +b.updatedAt - +a.updatedAt,
    );

    const running = previous.find((p) => isInsightPreparationRunning(p));

    const reusable =
      running ??
      (!input.regenerate
        ? previous.find(
            (p) =>
              p.status === "ready" && (p.ownerBrief ?? p.brief) === input.brief,
          )
        : undefined);

    if (reusable) {
      output.push(reusable);
      continue;
    }

    // Anchor regeneration to the latest completed version so concurrent clicks
    // claim the same next version while preserving all previous results.
    const generation = input.regenerate
      ? ":regenerate:" +
        (previous.find((p) => p.status === "ready")?._id ?? "initial")
      : "";

    const id = insightId(
      service.organizationId,
      insight._id,
      `${insight.revision}:${asset}:${briefHash}${generation}`,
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
      attemptId: randomUUID(),
      status: "queued",
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    if (existing) {
      const { _id: _recordId, ...values } = record;
      const claim = await preparations.updateOne(
        { _id: id, status: existing.status, updatedAt: existing.updatedAt },
        { $set: values, $unset: { error: "", result: "" } },
      );

      if (!claim.modifiedCount) {
        output.push((await preparations.findOne({ _id: id }))!);
        continue;
      }
    } else {
      try {
        await preparations.insertOne(record);
      } catch (error) {
        if ((error as { code?: number }).code !== 11000) throw error;

        output.push((await preparations.findOne({ _id: id }))!);
        continue;
      }
    }

    created.push(record);
    output.push(record);
  }

  if (!created.length) return output;

  const job: InsightPreparationJob = {
    _id: randomUUID(),
    organizationId: service.organizationId,
    user: access.user,
    insightId: insight._id,
    revision: insight.revision,
    assets: created.map((p) => p.asset),
    brief: input.brief,
    preparationIds: created.map((p) => p._id),
    attemptIds: Object.fromEntries(created.map((p) => [p._id, p.attemptId!])),
    status: "queued",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  try {
    await db
      .collection<InsightPreparationJob>(insightCollections.preparationJobs)
      .insertOne(job);

    await service.services.avoWorkerService.prepareInsightMaterials(job._id);
  } catch (error) {
    for (const record of created)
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
    .catch(() => undefined);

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
  const db = await getDbConnection();
  const jobs = db.collection<InsightPreparationJob>(
    insightCollections.preparationJobs,
  );

  const job = await jobs.findOne({ _id: jobId, organizationId });
  if (!job) throw new Error("Preparation job not found for organization");

  if (["ready", "failed"].includes(job.status)) {
    await notifyInsightPreparationOutcome(services, jobId, organizationId);
    return;
  }

  // BullMQ exclusively owns execution and stalled-job recovery for this job ID.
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
    ]).catch(() => undefined);
  }, 15000);

  let finalInfrastructureFailure: { error: unknown } | undefined;
  try {
    // Recovery after a worker crash can resume its own unfinished material attempts.
    for (const id of job.preparationIds)
      await preparations.updateOne(
        {
          _id: id,
          organizationId,
          attemptId: job.attemptIds[id],
          status: "preparing",
        },
        { $set: { status: "queued", updatedAt: new Date() } },
      );

    try {
      await prepare(job);
    } catch (error) {
      const rejected = error instanceof InsightPreparationRejectedError;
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

      for (const id of job.preparationIds)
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

    const results = (
      await preparations
        .find({ _id: { $in: job.preparationIds }, organizationId })
        .toArray()
    ).filter((p) => p.attemptId === job.attemptIds[p._id]);

    if (results.some((p) => ["queued", "preparing"].includes(p.status)))
      throw new Error("Preparation has unfinished materials");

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
  } finally {
    clearInterval(heartbeat);
  }

  await notifyInsightPreparationOutcome(services, jobId, organizationId);
  if (finalInfrastructureFailure) throw finalInfrastructureFailure.error;
}
