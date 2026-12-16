import { getLoggerFactory } from "@hacado/logger";
import type {
  AvoInsight,
  AvoInsightDetector,
  IAvoInsightProvider,
  InsightAccess,
  InsightAsset,
  InsightCandidate,
  InsightEvaluationTrigger,
  InsightMaterialDefinition,
  InsightPreference,
  InsightPreparation,
  InsightPreparationJob,
  InsightSettings,
  InsightView,
} from "@hacado/types/avo-insights";
import {
  BillingPlanTier,
  getMinimumPlanTierForApp,
  meetsMinimumPlanTier,
} from "@hacado/types/billing";
import {
  AVO_INSIGHT_DETECTED_EVENT_TYPE,
  systemEventSource,
} from "@hacado/types/events";
import type { IServicesContainer } from "@hacado/types/services";
import {
  canUseAvoInsights,
  hasPermission,
  meetsRequiredPermission,
} from "@hacado/utils/permissions";
import { canUseFeature } from "@hacado/utils/subscription";
import { DateTime } from "luxon";
import { createHash, randomUUID } from "node:crypto";
import { resolvePlanTierFromOrganization } from "../billing/subscription-entitlements";
import { getDbConnection } from "../database";
import { insightMaterialCatalog } from "./app-materials";
import { createCoreDetectors } from "./detectors";
import { buildInsightEmailDraft } from "./email-materials";
import { InsightPreparationRejectedError } from "./errors";

function summarizeMaterialStatus(
  jobs: Array<Pick<InsightPreparationJob, "status" | "createdAt">>,
) {
  if (jobs.some((job) => job.status === "preparing"))
    return "preparing" as const;

  if (jobs.some((job) => job.status === "queued")) return "queued" as const;

  return [...jobs].sort(
    (a, b) => +new Date(b.createdAt) - +new Date(a.createdAt),
  )[0]?.status;
}

export const insightCollections = {
  insights: "avo-insights",
  preferences: "avo-insight-preferences",
  preparations: "avo-insight-preparations",
  executions: "avo-insight-executions",
  evaluations: "avo-insight-evaluations",
  settings: "avo-insight-settings",
  campaigns: "avo-seasonal-campaigns",
  preparationJobs: "avo-insight-preparation-jobs",
} as const;

export const defaultInsightSettings: InsightSettings = {
  enabled: true,
  leadDays: 21,
  disabledOccasions: [],
  regionalOccasions: [],
};

export function insightId(
  organizationId: string,
  detectorId: string,
  occurrenceKey: string,
) {
  return createHash("sha256")
    .update(JSON.stringify([organizationId, detectorId, occurrenceKey]))
    .digest("hex");
}

export function candidateRevision(candidate: InsightCandidate) {
  // Freshness/expiry is deliberately outside the revision: daily refreshes must not invalidate approvals or unread state.
  const {
    expiresAt: _expiry,
    emailAction: _emailAction,
    ...content
  } = candidate;

  return createHash("sha256")
    .update(JSON.stringify(content))
    .digest("hex")
    .slice(0, 24);
}

export function canReadInsight(insight: AvoInsight, access: InsightAccess) {
  const user = access.user;
  if (!canUseAvoInsights(user)) return false;
  if (
    user.organizationId !== insight.organizationId ||
    user.memberStatus !== "active"
  )
    return false;

  if (
    !user.feesExempt &&
    !["active", "trialing"].includes(user.subscriptionStatus)
  )
    return false;

  if (
    insight.feature &&
    !canUseFeature(
      user.subscriptionPlanTier ?? BillingPlanTier.Free,
      insight.feature,
    )
  )
    return false;

  if (
    !insight.permissions.every((permission) =>
      meetsRequiredPermission(user, permission),
    )
  )
    return false;

  if (!insight.appIds.every((id) => access.accessibleAppIds.has(id)))
    return false;

  if (
    insight.memberIds.length &&
    !hasPermission(user, "appointment", "readAll") &&
    insight.memberIds.some((id) => id !== user.memberId)
  )
    return false;

  return true;
}

export class AvoInsightsService {
  constructor(
    readonly organizationId: string,
    readonly services: IServicesContainer,
  ) {}
  async settings(): Promise<InsightSettings> {
    const stored = await (await getDbConnection())
      .collection<
        InsightSettings & { organizationId: string }
      >(insightCollections.settings)
      .findOne({ organizationId: this.organizationId });

    const env =
      process.env.AVO_INSIGHTS_ENABLED !== "false" ||
      (process.env.AVO_INSIGHTS_ORGANIZATIONS ?? "")
        .split(",")
        .map((s) => s.trim())
        .includes(this.organizationId);

    return {
      ...defaultInsightSettings,
      enabled: env,
      ...(stored
        ? {
            enabled: stored.enabled,
            leadDays: stored.leadDays,
            disabledOccasions: stored.disabledOccasions,
            regionalOccasions: stored.regionalOccasions,
          }
        : {}),
    };
  }
  async setSettings(settings: InsightSettings) {
    await (await getDbConnection())
      .collection(insightCollections.settings)
      .updateOne(
        { organizationId: this.organizationId },
        { $set: { ...settings, organizationId: this.organizationId } },
        { upsert: true },
      );

    if (settings.enabled) await this.ensureScheduler();
    else
      await this.services.jobService.removeRepeatableJob(
        `avo-insights-${this.organizationId}`,
      );
  }
  async ensureScheduler() {
    await this.services.jobService.scheduleRepeatableJob(
      { type: "core", requestType: "avo-insights" },
      { id: `avo-insights-${this.organizationId}`, every: 30 * 60_000 },
    );
  }
  async detectors(now: Date) {
    const settings = await this.settings();
    const coreDetectors = createCoreDetectors({
      organizationId: this.organizationId,
      services: this.services,
      now,
      settings,
    });

    const org = await this.services.organizationService.getOrganization();
    const plan = resolvePlanTierFromOrganization(org) ?? BillingPlanTier.Free;
    const subscriptionActive =
      !!org &&
      (org.feesExempt === true ||
        ["active", "trialing"].includes(org.polarSubscriptionStatus ?? ""));

    const eligible = (detector: AvoInsightDetector) =>
      !detector.feature ||
      (subscriptionActive && canUseFeature(plan, detector.feature));

    const detectors = coreDetectors.filter(eligible);

    const apps = (
      await this.services.connectedAppsService.getAppsByScope(
        "avo-insight-provider",
      )
    ).filter(
      (a) =>
        subscriptionActive &&
        a.status === "connected" &&
        meetsMinimumPlanTier(
          plan,
          getMinimumPlanTierForApp(
            this.services.connectedAppsService.getAppMetadata(a.name),
          ),
        ),
    );

    for (const app of apps) {
      const { service } =
        await this.services.connectedAppsService.getAppService<
          Partial<IAvoInsightProvider>
        >(app._id);

      if (!service.getInsightDetectors) continue;

      for (const detector of service.getInsightDetectors(app)) {
        if (!eligible(detector)) continue;

        const id = `app:${app._id}:${detector.id}`;
        detectors.push({
          ...detector,
          id,
          async detect(context) {
            return (await detector.detect(context)).map((candidate) => ({
              ...candidate,
              detectorId: id,
              appIds: [...new Set([...candidate.appIds, app._id])],
            }));
          },
        });
      }
    }

    return detectors;
  }
  async evaluate(
    options: {
      event?: string;
      trigger?: InsightEvaluationTrigger;
      detectorId?: string;
      force?: boolean;
      now?: Date;
    } = {},
  ) {
    const now = options.now ?? new Date();
    if (!(await this.settings()).enabled) return;

    const org = await this.services.organizationService.getOrganization();
    if (
      !org ||
      (!org.feesExempt &&
        !["active", "trialing"].includes(org.polarSubscriptionStatus ?? ""))
    )
      return;

    const logger = getLoggerFactory(
      "AvoInsights",
      this.organizationId,
    )("evaluate");

    const lock = `avo:evaluation:${this.organizationId}`;
    const token = randomUUID();
    if (
      !(await this.services.redisClient.set(lock, token, "PX", 300_000, "NX"))
    )
      return;

    const renewal = setInterval(() => {
      void this.services.redisClient
        .eval(
          "if redis.call('get',KEYS[1]) == ARGV[1] then return redis.call('pexpire',KEYS[1],ARGV[2]) end",
          1,
          lock,
          token,
          300_000,
        )
        .catch((error) =>
          logger.error({ error }, "Insight lease renewal failed"),
        );
    }, 30_000);

    try {
      const general =
        await this.services.configurationService.getConfiguration("general");

      const local = DateTime.fromJSDate(now, { zone: general.timeZone });
      const db = await getDbConnection();
      const collection = db.collection<AvoInsight>(insightCollections.insights);
      const installedAppIds = (
        await this.services.connectedAppsService.getApps()
      )
        .filter((a) => a.status === "connected")
        .map((a) => a._id);

      await collection.updateMany(
        {
          organizationId: this.organizationId,
          status: "active",
          appIds: { $elemMatch: { $nin: installedAppIds } },
        },
        { $set: { status: "invalidated", updatedAt: now } },
      );

      const detectors = await this.detectors(now);
      const known = detectors.map((d) => d.id);
      await collection.updateMany(
        {
          organizationId: this.organizationId,
          status: "active",
          detectorId: { $nin: known },
        },
        { $set: { status: "invalidated", updatedAt: now } },
      );

      for (const detector of detectors) {
        if (options.detectorId && detector.id !== options.detectorId) continue;
        if (
          options.event &&
          !detector.events.some((pattern) =>
            pattern.endsWith("*")
              ? options.event!.startsWith(pattern.slice(0, -1))
              : pattern === options.event,
          )
        )
          continue;

        const period =
          detector.cadence === "weekly"
            ? local.startOf("week").toISODate()!
            : local.toISODate()!;

        // Event, manual, and action revalidation runs must not consume the
        // scheduled daily/weekly checkpoint, including runs before 08:00.
        const scheduled =
          !options.force &&
          !options.event &&
          !options.detectorId &&
          (options.trigger ?? "automatic") === "automatic" &&
          detector.cadence !== "interval";

        const evaluationId = insightId(
          this.organizationId,
          detector.id,
          `scheduled:${period}`,
        );

        if (scheduled) {
          if (local.hour < 8) continue;
          if (
            await db
              .collection(insightCollections.evaluations)
              .findOne({ _id: evaluationId as never, completed: true })
          )
            continue;
        }

        try {
          const candidates = await detector.detect({
            organizationId: this.organizationId,
            services: this.services,
            now,
          });

          // A lost lease must never overwrite a newer evaluation.
          if ((await this.services.redisClient.get(lock)) !== token)
            throw new Error("Insight evaluation lease lost");

          const ids: string[] = [];
          for (const candidate of candidates) {
            if (
              candidate.feature &&
              !canUseFeature(
                resolvePlanTierFromOrganization(org) ?? BillingPlanTier.Free,
                candidate.feature,
              )
            )
              continue;

            const _id = insightId(
              this.organizationId,
              detector.id,
              candidate.occurrenceKey,
            );

            ids.push(_id);
            await collection.updateOne(
              { _id, organizationId: this.organizationId },
              {
                $set: {
                  ...candidate,
                  detectorId: detector.id,
                  organizationId: this.organizationId,
                  revision: candidateRevision(candidate),
                  evaluatedAt: now,
                  updatedAt: now,
                },
                $setOnInsert: {
                  status: "active",
                  createdAt: now,
                  notificationStatus:
                    (options.trigger ?? "automatic") === "automatic"
                      ? "pending"
                      : "suppressed",
                },
              },
              { upsert: true },
            );

            await collection.updateOne(
              {
                _id,
                organizationId: this.organizationId,
                manualResolution: { $exists: false },
                status: { $ne: "active" },
              },
              { $set: { status: "active" } },
            );
          }

          await collection.updateMany(
            {
              organizationId: this.organizationId,
              detectorId: detector.id,
              status: "active",
              expiresAt: { $gt: now },
              _id: { $nin: ids },
            },
            { $set: { status: "resolved", updatedAt: now } },
          );

          if (scheduled)
            await db
              .collection<{
                _id: string;
                organizationId: string;
                completed: boolean;
                updatedAt: Date;
              }>(insightCollections.evaluations)
              .updateOne(
                { _id: evaluationId },
                {
                  $set: {
                    organizationId: this.organizationId,
                    completed: true,
                    updatedAt: now,
                  },
                },
                { upsert: true },
              );

          logger.info(
            { detectorId: detector.id, count: candidates.length },
            "Insight detector evaluated",
          );
        } catch (error) {
          logger.error(
            { error, detectorId: detector.id },
            "Insight detector failed; retaining previous findings",
          );

          if (options.detectorId) throw error;
        }
      }

      await collection.updateMany(
        {
          organizationId: this.organizationId,
          status: "active",
          expiresAt: { $lte: now },
        },
        { $set: { status: "expired", updatedAt: now } },
      );

      if ((options.trigger ?? "automatic") === "automatic") {
        const pending = await collection
          .find({
            organizationId: this.organizationId,
            status: "active",
            notificationStatus: "pending",
            expiresAt: { $gt: now },
          })
          .toArray();

        for (const insight of pending) {
          if ((await this.services.redisClient.get(lock)) !== token)
            throw new Error("Insight evaluation lease lost");

          try {
            await this.services.eventService.emit(
              AVO_INSIGHT_DETECTED_EVENT_TYPE,
              { insightId: insight._id, detectorId: insight.detectorId },
              systemEventSource,
            );

            await collection.updateOne(
              {
                _id: insight._id,
                organizationId: this.organizationId,
                notificationStatus: "pending",
              },
              { $set: { notificationStatus: "sent" } },
            );
          } catch (error) {
            logger.error(
              { error, insightId: insight._id },
              "New insight notification remains pending for retry",
            );
          }
        }
      }

      await this.services.dashboardNotificationsService.publishNotification({
        type: "avo-insights-changed",
      });
    } finally {
      clearInterval(renewal);
      await this.services.redisClient.eval(
        "if redis.call('get',KEYS[1]) == ARGV[1] then return redis.call('del',KEYS[1]) end",
        1,
        lock,
        token,
      );
    }
  }
  async list(
    access: InsightAccess,
    options: {
      memberId?: string;
      entityType?: string;
      entityId?: string;
      view?: string;
    } = {},
  ): Promise<InsightView[]> {
    if (!(await this.settings()).enabled) return [];

    const db = await getDbConnection();
    const all = await db
      .collection<AvoInsight>(insightCollections.insights)
      .find({
        organizationId: this.organizationId,
        ...(options.view === "resolved"
          ? { status: "resolved" as const }
          : options.view === "all"
            ? {
                $or: [
                  { status: "active" as const, expiresAt: { $gt: new Date() } },
                  { status: "resolved" as const },
                ],
              }
            : { status: "active" as const, expiresAt: { $gt: new Date() } }),
      })
      .limit(2001)
      .toArray();

    if (all.length > 2000) throw new Error("Insight feed exceeds limit");

    const preferences = await db
      .collection<InsightPreference>(insightCollections.preferences)
      .find({
        organizationId: this.organizationId,
        memberId: access.user.memberId,
      })
      .toArray();

    const jobs = await db
      .collection<InsightPreparationJob>(insightCollections.preparationJobs)
      .find(
        {
          organizationId: this.organizationId,
          insightId: { $in: all.map((insight) => insight._id) },
        },
        { projection: { insightId: 1, revision: 1, status: 1, createdAt: 1 } },
      )
      .toArray();

    const revisions = new Map(
      all.map((insight) => [insight._id, insight.revision]),
    );

    const perInsight = new Map<string, InsightPreparationJob[]>();
    for (const job of jobs)
      if (revisions.get(job.insightId) === job.revision)
        perInsight.set(job.insightId, [
          ...(perInsight.get(job.insightId) ?? []),
          job,
        ]);

    const now = Date.now();
    return all
      .filter((i) => canReadInsight(i, access))
      .filter(
        (i) =>
          !options.memberId ||
          i.memberIds.length === 0 ||
          i.memberIds.includes(options.memberId),
      )
      .filter(
        (i) =>
          !options.entityId ||
          i.entityRefs.some(
            (ref) =>
              ref.id === options.entityId &&
              (!options.entityType || ref.type === options.entityType),
          ),
      )
      .map((insight) => {
        const pref = preferences.find((p) => p.insightId === insight._id);
        return {
          ...insight,
          unread:
            insight.status === "active" &&
            pref?.readRevision !== insight.revision,
          materialStatus: summarizeMaterialStatus(
            perInsight.get(insight._id) ?? [],
          ),
          dismissed: pref?.dismissed ?? false,
          snoozedUntil: pref?.snoozedUntil,
          stale:
            insight.status === "active" &&
            now - +insight.evaluatedAt > (insight.staleAfterMs ?? 36 * 3600000),
        };
      })
      .filter((i) =>
        options.view === "dismissed"
          ? i.dismissed
          : options.view === "snoozed"
            ? !i.dismissed && !!i.snoozedUntil && +i.snoozedUntil > now
            : options.view === "all" || options.view === "resolved"
              ? true
              : !i.dismissed && (!i.snoozedUntil || +i.snoozedUntil <= now),
      )
      .sort(
        (a, b) =>
          ({ urgent: 0, high: 1, normal: 2 })[a.priority] -
            { urgent: 0, high: 1, normal: 2 }[b.priority] ||
          +a.expiresAt - +b.expiresAt ||
          +b.updatedAt - +a.updatedAt,
      );
  }
  async get(
    id: string,
    access: InsightAccess,
    revalidate = false,
    allowInactive = false,
  ) {
    if (!(await this.settings()).enabled)
      throw new InsightPreparationRejectedError("Insights are disabled");

    const collection = (await getDbConnection()).collection<AvoInsight>(
      insightCollections.insights,
    );

    let insight = await collection.findOne({
      _id: id,
      organizationId: this.organizationId,
    });

    if (!insight || !canReadInsight(insight, access))
      throw new InsightPreparationRejectedError("Insight not found");

    if (revalidate) {
      await this.evaluate({
        detectorId: insight.detectorId,
        force: true,
        trigger: "revalidation",
      });

      insight = await collection.findOne({
        _id: id,
        organizationId: this.organizationId,
      });
    }

    if (
      !insight ||
      !canReadInsight(insight, access) ||
      (!allowInactive &&
        (insight.status !== "active" || +insight.expiresAt <= Date.now()))
    )
      throw new InsightPreparationRejectedError(
        "Insight is no longer actionable",
      );

    if (revalidate && Date.now() - +insight.evaluatedAt > 30_000)
      throw new Error("Insight evaluation is busy; please retry");

    return insight;
  }
  async preference(
    id: string,
    access: InsightAccess,
    action: "read" | "dismiss" | "snooze" | "restore",
    snoozeDuration: "tomorrow" | "three-days" | "next-week" = "tomorrow",
  ) {
    const insight = await this.get(id, access, false, true);
    const general =
      await this.services.configurationService.getConfiguration("general");

    const snoozedUntil = DateTime.now()
      .setZone(general.timeZone)
      .plus({
        days: { tomorrow: 1, "three-days": 3, "next-week": 7 }[snoozeDuration],
      })
      .startOf("day")
      .set({ hour: 8 })
      .toJSDate();

    const values =
      action === "read"
        ? { readRevision: insight.revision }
        : action === "dismiss"
          ? { dismissed: true }
          : action === "snooze"
            ? { snoozedUntil }
            : { dismissed: false, snoozedUntil: new Date(0) };

    await (await getDbConnection())
      .collection<InsightPreference>(insightCollections.preferences)
      .updateOne(
        {
          organizationId: this.organizationId,
          memberId: access.user.memberId,
          insightId: id,
        },
        {
          $set: values,
          $setOnInsert: {
            _id: insightId(this.organizationId, access.user.memberId, id),
          },
        },
        { upsert: true },
      );
  }
  async rememberMaterialSelection(
    id: string,
    access: InsightAccess,
    assets: InsightAsset[],
    brief: string,
  ) {
    await this.get(id, access, false, true);
    await (await getDbConnection())
      .collection<InsightPreference>(insightCollections.preferences)
      .updateOne(
        {
          organizationId: this.organizationId,
          memberId: access.user.memberId,
          insightId: id,
        },
        {
          $set: {
            materialSelection: {
              assets: [...new Set(assets)],
              brief,
              updatedAt: new Date(),
            },
          },
          $setOnInsert: {
            _id: insightId(this.organizationId, access.user.memberId, id),
          },
        },
        { upsert: true },
      );
  }
  async materialSelection(id: string, access: InsightAccess) {
    const insight = await this.get(id, access, false, true);
    const preference = await (await getDbConnection())
      .collection<InsightPreference>(insightCollections.preferences)
      .findOne({
        organizationId: this.organizationId,
        memberId: access.user.memberId,
        insightId: id,
      });

    if (!preference?.materialSelection) return null;

    const allowed = await this.allowedAssets(insight, access);
    return {
      ...preference.materialSelection,
      assets: preference.materialSelection.assets.filter((asset) =>
        allowed.includes(asset),
      ),
    };
  }
  async emailDraft(preparationId: string, access: InsightAccess) {
    const preparation = await (await getDbConnection())
      .collection<InsightPreparation>(insightCollections.preparations)
      .findOne({
        _id: preparationId,
        organizationId: this.organizationId,
        asset: "email",
        status: "ready",
      });

    if (!preparation) throw new Error("Prepared email not found");

    const insight = await this.get(preparation.insightId, access, true);
    if (insight.revision !== preparation.revision)
      throw new Error("Insight changed; review the current evidence");

    if (!(await this.allowedAssets(insight, access)).includes("email"))
      throw new Error("Email preparation is no longer accessible");

    return buildInsightEmailDraft(this.services, insight, preparation);
  }
  async setResolved(
    id: string,
    access: InsightAccess,
    revision: string,
    resolved: boolean,
  ) {
    const insight = await this.get(id, access, !resolved, true);
    if (insight.revision !== revision)
      throw new Error("Insight changed; review the current evidence");

    if (resolved && insight.status === "resolved") return insight;
    if (resolved && insight.status !== "active")
      throw new Error("This insight is no longer active");

    if (
      !resolved &&
      (!insight.manualResolution || +insight.expiresAt <= Date.now())
    )
      throw new Error("This insight cannot be reopened");

    const changed = await (await getDbConnection())
      .collection<AvoInsight>(insightCollections.insights)
      .updateOne(
        { _id: id, organizationId: this.organizationId, revision },
        resolved
          ? {
              $set: {
                status: "resolved",
                manualResolution: {
                  memberId: access.user.memberId,
                  at: new Date(),
                },
                updatedAt: new Date(),
              },
            }
          : {
              $set: { status: "active", updatedAt: new Date() },
              $unset: { manualResolution: "" },
            },
      );

    if (!changed.matchedCount && !changed.modifiedCount)
      throw new Error("Insight changed; refresh and retry");

    await this.services.dashboardNotificationsService.publishNotification({
      type: "avo-insights-changed",
    });
  }
  async materialStatus(id: string, revision: string) {
    const jobs = await (
      await getDbConnection()
    )
      .collection<InsightPreparationJob>(insightCollections.preparationJobs)
      .find(
        { organizationId: this.organizationId, insightId: id, revision },
        { projection: { status: 1, createdAt: 1 } },
      )
      .toArray();

    return summarizeMaterialStatus(jobs);
  }
  private async materialCatalog(access: InsightAccess, insight?: AvoInsight) {
    const appMaterials = await insightMaterialCatalog(
      this.services,
      access.accessibleAppIds,
      insight,
    );

    const materials: InsightMaterialDefinition[] = [
      {
        asset: "page",
        label: "admin.avoInsights.assets.page",
        permissions: [{ resource: "page", action: "update" }],
      },
      {
        asset: "banner",
        label: "admin.avoInsights.assets.banner",
        permissions: [{ resource: "page", action: "update" }],
      },
      {
        asset: "email",
        label: "admin.avoInsights.assets.email",
        permissions: [
          { resource: "customer", action: "read" },
          { resource: "communication", action: "send" },
        ],
      },
      {
        asset: "social",
        label: "admin.avoInsights.assets.social",
        permissions: [],
      },
      ...appMaterials.definitions,
    ];

    const definitions = materials.filter(
      (material) =>
        material.permissions.every((p) =>
          meetsRequiredPermission(access.user, p),
        ) &&
        (!material.feature ||
          canUseFeature(
            access.user.subscriptionPlanTier ?? BillingPlanTier.Free,
            material.feature,
          )),
    );

    return { definitions, suggested: appMaterials.suggested };
  }
  async materialDefinitions(access: InsightAccess, insight?: AvoInsight) {
    return (await this.materialCatalog(access, insight)).definitions;
  }
  async allowedAssets(
    insight: AvoInsight,
    access: InsightAccess,
  ): Promise<InsightAsset[]> {
    const catalog = await this.materialCatalog(access, insight);
    const requested = [
      ...insight.actions.flatMap((action) => action.assets ?? []),
      ...catalog.suggested,
    ];

    const allowed = new Set(
      catalog.definitions.map((material) => material.asset),
    );

    return [...new Set(requested)].filter((asset) => allowed.has(asset));
  }
  async preparations(id: string, access: InsightAccess) {
    const insight = await this.get(id, access, false, true);
    const assets = await this.allowedAssets(insight, access);
    return (await getDbConnection())
      .collection<InsightPreparation>(insightCollections.preparations)
      .find({
        organizationId: this.organizationId,
        insightId: id,
        asset: { $in: assets },
      })
      .sort({ createdAt: -1 })
      .toArray();
  }
}
