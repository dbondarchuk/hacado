import { getLoggerFactory } from "@hacado/logger";
import type {
  AvoInsight,
  AvoInsightDetector,
  IAvoInsightProvider,
  InsightAccess,
  InsightAsset,
  InsightCandidate,
  InsightEvaluationTrigger,
  InsightFeed,
  InsightMaterialDefinition,
  InsightMaterialReference,
  InsightPreference,
  InsightPreparation,
  InsightPreparationJob,
  InsightSettings,
} from "@hacado/types/avo-insights";
import { INSIGHT_PREPARATION_STALE_MS } from "@hacado/types/avo-insights";
import {
  BillingPlanTier,
  FREE_TIER_DISABLED_FEATURES,
  getMinimumPlanTierForApp,
  meetsMinimumPlanTier,
} from "@hacado/types/billing";
import { sendEmailCommunicationRequestSchema } from "@hacado/types/communication";
import {
  AVO_INSIGHT_DETECTED_EVENT_TYPE,
  systemEventSource,
} from "@hacado/types/events";
import type {
  InsightAccessResult,
  IServicesContainer,
} from "@hacado/types/services";
import type { RequiredPermission, SessionUser } from "@hacado/types/users";
import { teamPermissionStatements } from "@hacado/types/users";
import { filterConnectedAppsForUser } from "@hacado/utils/app-access";
import {
  canUseAvoInsights,
  hasPermission,
  meetsRequiredPermission,
  subscriptionAllowsMultipleUsers,
} from "@hacado/utils/permissions";
import { canUseFeature } from "@hacado/utils/subscription";
import { DateTime } from "luxon";
import type { AnyBulkWriteOperation, Document } from "mongodb";
import { createHash, randomUUID } from "node:crypto";
import { resolvePlanTierFromOrganization } from "../billing/subscription-entitlements";
import { resolveAvailableUsers } from "../billing/user-slots";
import { getDbConnection } from "../database";
import {
  coreTemplateResourceProvider,
  coreTemplateResourceProviders,
  resolveTemplateResourceProvider,
} from "../template-resources";
import { insightMaterialCatalog } from "./app-materials";
import { createCoreDetectors, detectorFeatures } from "./detectors";
import {
  buildInsightEmailDraft,
  getInsightEmailAction,
} from "./email-materials";
import { InsightPreparationRejectedError } from "./errors";
import {
  captureMaterialBindings,
  collectEmailBindings,
  mergeBindingArguments,
} from "./material-bindings";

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
  insights: {
    seasonal: { leadDays: 21, disabledOccasions: [], regionalOccasions: [] },
  },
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
  const { expiresAt: _expiry, ...content } = candidate;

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
  ) {
    return false;
  }

  if (
    !user.feesExempt &&
    !["active", "trialing"].includes(user.subscriptionStatus)
  ) {
    return false;
  }

  const feature = insight.feature ?? detectorFeatures[insight.detectorId];
  if (feature && !canUseFeature(user.subscriptionPlanTier, feature)) {
    return false;
  }

  if (
    insight.detectorId === "staff-capacity" &&
    !subscriptionAllowsMultipleUsers(user.availableUsers, user.feesExempt)
  ) {
    return false;
  }

  if (
    !insight.permissions.every((permission) =>
      meetsRequiredPermission(user, permission),
    )
  ) {
    return false;
  }

  if (!insight.appIds.every((id) => access.accessibleAppIds.has(id))) {
    return false;
  }

  if (
    insight.memberIds.length &&
    !hasPermission(user, "appointment", "readAll") &&
    insight.memberIds.some((id) => id !== user.memberId)
  ) {
    return false;
  }

  return true;
}

export type InsightFeedOptions = {
  memberId?: string;
  entityType?: string;
  entityId?: string;
  view?: string;
  category?: string;
  page?: number;
  limit?: number;
};

export type { InsightFeed } from "@hacado/types/avo-insights";

export class AvoInsightsService {
  constructor(
    readonly organizationId: string,
    readonly services: IServicesContainer,
  ) {}
  async uiEnabled(user: SessionUser | null | undefined) {
    if (!canUseAvoInsights(user)) return false;

    return (await this.settings()).enabled;
  }

  /** Reload membership and billing for both interactive and background actors. */
  async getAccessForUser(
    sessionUser: SessionUser,
  ): Promise<InsightAccessResult> {
    const services = this.services;
    const logger = getLoggerFactory(
      "AvoInsightAccess",
      sessionUser?.organizationId,
    )("getInsightAccessForUser");

    logger.debug({ event: "function.enter" }, "Checking insight access");
    if (
      sessionUser?.organizationId !== this.organizationId ||
      sessionUser.memberStatus !== "active"
    ) {
      logger.warn({ reason: "inactive_session" }, "Insight access rejected");
      throw new InsightPreparationRejectedError("Unauthorized");
    }

    const [member, org] = await Promise.all([
      services.teamService.getMemberById(sessionUser.memberId),
      services.organizationService.getOrganization(),
    ]);

    if (
      !member ||
      member.status !== "active" ||
      member.userId !== sessionUser.id ||
      member.organizationId !== sessionUser.organizationId ||
      !org
    ) {
      logger.warn(
        { reason: "membership_or_organization_unavailable" },
        "Insight access rejected",
      );

      throw new InsightPreparationRejectedError("Unauthorized");
    }

    const user = {
      ...sessionUser,
      role: member.role,
      memberRole: member.role,
      memberStatus: member.status,
      subscriptionPlanTier:
        resolvePlanTierFromOrganization(org) ?? BillingPlanTier.Free,
      subscriptionStatus:
        org.polarSubscriptionStatus ?? sessionUser.subscriptionStatus,
      feesExempt: org.feesExempt === true,
    };

    if (!canUseAvoInsights(user)) {
      logger.warn(
        { reason: "permission_or_subscription" },
        "Insight access rejected",
      );

      throw new InsightPreparationRejectedError("Forbidden");
    }

    const owners = new Set(
      (await services.teamService.getActiveMembers())
        .filter((member) => member.role === "owner")
        .map((member) => member._id),
    );

    const accessibleApps = filterConnectedAppsForUser(
      user,
      (await services.connectedAppsService.getApps()).map((app) => ({
        ...app,
        target:
          services.connectedAppsService.getAppMetadata(app.name)?.target ??
          "company",
      })),
      owners,
    );

    const apps = accessibleApps.filter(
      (a) =>
        a.status === "connected" &&
        meetsMinimumPlanTier(
          user.subscriptionPlanTier,
          getMinimumPlanTierForApp(
            services.connectedAppsService.getAppMetadata(a.name),
          ),
        ),
    );

    const access: InsightAccess = {
      user,
      accessibleAppIds: new Set(apps.map((a) => a._id)),
    };

    logger.debug(
      { event: "function.return", accessibleAppCount: apps.length },
      "Insight access granted",
    );

    return {
      services,
      access,
      apps,
      service: this,
    };
  }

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

    return stored
      ? { enabled: stored.enabled, insights: stored.insights }
      : { ...defaultInsightSettings, enabled: env };
  }
  async setSettings(settings: InsightSettings) {
    await (await getDbConnection())
      .collection(insightCollections.settings)
      .updateOne(
        { organizationId: this.organizationId },
        {
          $set: {
            enabled: settings.enabled,
            insights: settings.insights,
            organizationId: this.organizationId,
          },
        },
        { upsert: true },
      );

    const disabledIds = Object.entries(settings.insights ?? {})
      .filter(([, value]) => value.disable)
      .map(([id]) => id);

    if (disabledIds.length) {
      await (await getDbConnection())
        .collection(insightCollections.insights)
        .updateMany(
          {
            organizationId: this.organizationId,
            status: "active",
            detectorId: { $in: disabledIds },
          },
          { $set: { status: "invalidated", updatedAt: new Date() } },
        );
    }

    if (settings.enabled) await this.ensureScheduler();
    else {
      await this.services.jobService.removeRepeatableJob(
        `avo-insights-${this.organizationId}`,
      );
    }
  }
  async ensureScheduler() {
    await this.services.jobService.scheduleRepeatableJob(
      { type: "core", requestType: "avo-insights" },
      { id: `avo-insights-${this.organizationId}`, every: 30 * 60_000 },
    );
  }
  async detectors(now: Date, includeDisabled = false) {
    const logger = getLoggerFactory(
      "AvoInsights",
      this.organizationId,
    )("detectors");

    const settings = await this.settings();
    const coreDetectors = createCoreDetectors({
      organizationId: this.organizationId,
      services: this.services,
      now,
      settings,
    });

    const org = await this.services.organizationService.getOrganization();
    const plan = resolvePlanTierFromOrganization(org);
    const subscriptionActive =
      !!org &&
      (org.feesExempt === true ||
        ["active", "trialing"].includes(org.polarSubscriptionStatus ?? ""));

    const eligible = (detector: AvoInsightDetector) =>
      !detector.feature ||
      (subscriptionActive && canUseFeature(plan, detector.feature));

    // Keep the implementations available, but pause these low-value insights.
    const pausedCoreDetectors = new Set(["tomorrow", "upcoming-capacity"]);
    const detectors = coreDetectors.filter(
      (detector) =>
        eligible(detector) &&
        (detector.id !== "staff-capacity" ||
          subscriptionAllowsMultipleUsers(
            resolveAvailableUsers(org),
            org?.feesExempt,
          )) &&
        !pausedCoreDetectors.has(detector.id) &&
        (includeDisabled || !settings.insights?.[detector.id]?.disable),
    );

    const eligibleCoreCount = detectors.length;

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

      if (!service.getInsightDetectors) {
        logger.debug(
          { appId: app._id, reason: "provider_unavailable" },
          "Insight provider skipped",
        );

        continue;
      }

      for (const detector of service.getInsightDetectors(app)) {
        if (!eligible(detector)) {
          logger.debug(
            {
              appId: app._id,
              detectorId: detector.id,
              feature: detector.feature,
              reason: "feature_unavailable",
            },
            "Insight detector skipped",
          );

          continue;
        }

        const id = `app:${app._id}:${detector.id}`;
        if (!includeDisabled && settings.insights?.[id]?.disable) continue;

        detectors.push({
          ...detector,
          id,
          appName: app.name,
          appDisplayName: this.services.connectedAppsService.getAppMetadata(
            app.name,
          )?.displayName,
          async detect(context) {
            return (await detector.detect(context)).map((candidate) => ({
              ...candidate,
              detectorId: id,
              feature: candidate.feature ?? detector.feature,
              appIds: [...new Set([...candidate.appIds, app._id])],
            }));
          },
        });
      }
    }

    logger.debug(
      {
        coreCount: coreDetectors.length,
        eligibleCoreCount,
        providerCount: apps.length,
        detectorCount: detectors.length,
      },
      "Insight detectors discovered",
    );

    return detectors;
  }
  async validateMaterialAction(
    insight: InsightCandidate,
    asset: InsightAsset,
    kind: string,
  ) {
    const now = new Date();
    const detector = (await this.detectors(now)).find(
      (item) => item.id === insight.detectorId,
    );

    if (!detector?.validateAction) {
      getLoggerFactory(
        "AvoInsights",
        this.organizationId,
      )("validateMaterialAction").debug(
        {
          detectorId: insight.detectorId,
          asset,
          kind,
          reason: "validator_unavailable",
        },
        "Insight action validation rejected",
      );

      return false;
    }

    return detector.validateAction(
      insight,
      { asset, kind },
      { organizationId: this.organizationId, services: this.services, now },
    );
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
    const logger = getLoggerFactory(
      "AvoInsights",
      this.organizationId,
    )("evaluate");

    const startedAt = Date.now();
    logger.debug(
      {
        event: "function.enter",
        trigger: options.trigger ?? "automatic",
        sourceEvent: options.event,
        detectorId: options.detectorId,
        force: !!options.force,
      },
      "Insight evaluation started",
    );

    if (
      !(
        await this.settings().catch((error) => {
          logger.error(
            { event: "function.error", err: error },
            "Unable to load insight settings",
          );

          throw error;
        })
      ).enabled
    ) {
      logger.debug(
        { event: "function.return", reason: "disabled" },
        "Insight evaluation skipped",
      );

      return;
    }

    const org = await this.services.organizationService
      .getOrganization()
      .catch((error) => {
        logger.error(
          { event: "function.error", err: error },
          "Unable to load insight organization",
        );

        throw error;
      });

    if (
      !org ||
      (!org.feesExempt &&
        !["active", "trialing"].includes(org.polarSubscriptionStatus ?? ""))
    ) {
      logger.debug(
        { event: "function.return", reason: "subscription_inactive" },
        "Insight evaluation skipped",
      );

      return;
    }

    const lock = `avo:evaluation:${this.organizationId}`;
    const token = randomUUID();
    if (
      !(await this.services.redisClient
        .set(lock, token, "PX", 300_000, "NX")
        .catch((error) => {
          logger.error(
            { event: "function.error", err: error },
            "Unable to acquire insight evaluation lease",
          );

          throw error;
        }))
    ) {
      logger.debug(
        { event: "function.return", reason: "lease_held" },
        "Insight evaluation skipped",
      );

      return;
    }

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
          logger.error({ err: error }, "Insight lease renewal failed"),
        );
    }, 30_000);

    try {
      logger.debug(
        { stage: "load_configuration" },
        "Loading insight evaluation configuration",
      );

      const general =
        await this.services.configurationService.getConfiguration("general");

      const local = DateTime.fromJSDate(now, { zone: general.timeZone });
      logger.debug(
        { stage: "connect_database" },
        "Opening insight evaluation collection",
      );

      const db = await getDbConnection();
      const collection = db.collection<AvoInsight>(insightCollections.insights);
      const installedAppIds = (
        await this.services.connectedAppsService.getApps()
      )
        .filter((a) => a.status === "connected")
        .map((a) => a._id);

      logger.debug(
        {
          stage: "invalidate_disconnected_apps",
          installedAppCount: installedAppIds.length,
        },
        "Invalidating inaccessible insight occurrences",
      );

      await collection.updateMany(
        {
          organizationId: this.organizationId,
          status: "active",
          appIds: { $elemMatch: { $nin: installedAppIds } },
        },
        { $set: { status: "invalidated", updatedAt: now } },
      );

      const detectors = await this.detectors(now);
      logger.debug(
        {
          detectorCount: detectors.length,
          installedAppCount: installedAppIds.length,
        },
        "Insight detectors loaded",
      );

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
        if (options.detectorId && detector.id !== options.detectorId) {
          logger.debug(
            { detectorId: detector.id, reason: "different_detector_requested" },
            "Insight detector skipped",
          );

          continue;
        }

        if (
          options.event &&
          !detector.events.some((pattern) =>
            pattern.endsWith("*")
              ? options.event!.startsWith(pattern.slice(0, -1))
              : pattern === options.event,
          )
        ) {
          logger.debug(
            {
              detectorId: detector.id,
              sourceEvent: options.event,
              reason: "event_not_subscribed",
            },
            "Insight detector skipped",
          );

          continue;
        }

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
          if (local.hour < 8) {
            logger.debug(
              { detectorId: detector.id, reason: "before_checkpoint" },
              "Insight detector skipped",
            );

            continue;
          }

          if (
            await db
              .collection(insightCollections.evaluations)
              .findOne({ _id: evaluationId as never, completed: true })
          ) {
            logger.debug(
              { detectorId: detector.id, reason: "checkpoint_complete" },
              "Insight detector skipped",
            );

            continue;
          }
        }

        const detectorStartedAt = Date.now();
        logger.debug(
          {
            detectorId: detector.id,
            cadence: detector.cadence,
            scheduled,
            sourceEvent: options.event,
          },
          "Insight detector started",
        );

        try {
          const candidates = await detector.detect({
            organizationId: this.organizationId,
            services: this.services,
            now,
          });

          // A lost lease must never overwrite a newer evaluation.
          if ((await this.services.redisClient.get(lock)) !== token) {
            throw new Error("Insight evaluation lease lost");
          }

          logger.debug(
            {
              detectorId: detector.id,
              candidateCount: candidates.length,
              stage: "persist_candidates",
            },
            "Persisting insight detector results",
          );

          const ids: string[] = [];
          for (const candidate of candidates) {
            if (
              candidate.feature &&
              !canUseFeature(
                resolvePlanTierFromOrganization(org),
                candidate.feature,
              )
            ) {
              logger.debug(
                {
                  detectorId: detector.id,
                  feature: candidate.feature,
                  reason: "feature_unavailable",
                },
                "Insight candidate skipped",
              );

              continue;
            }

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

          logger.debug(
            {
              detectorId: detector.id,
              persistedCount: ids.length,
              stage: "resolve_missing",
            },
            "Resolving missing insight occurrences",
          );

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

          if (scheduled) {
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
          }

          logger.debug(
            {
              detectorId: detector.id,
              cadence: detector.cadence,
              scheduled,
              count: candidates.length,
              persistedCount: ids.length,
              durationMs: Date.now() - detectorStartedAt,
            },
            "Insight detector evaluated",
          );
        } catch (error) {
          logger.error(
            {
              err: error,
              detectorId: detector.id,
              cadence: detector.cadence,
              durationMs: Date.now() - detectorStartedAt,
            },
            "Insight detector failed; retaining previous findings",
          );

          if (options.detectorId) throw error;
        }
      }

      logger.debug(
        { stage: "expire_occurrences" },
        "Expiring insight occurrences",
      );

      await collection.updateMany(
        {
          organizationId: this.organizationId,
          status: "active",
          expiresAt: { $lte: now },
        },
        { $set: { status: "expired", updatedAt: now } },
      );

      if ((options.trigger ?? "automatic") === "automatic") {
        logger.debug(
          { stage: "load_pending_notifications" },
          "Loading pending insight notifications",
        );

        const pending = collection
          .find({
            organizationId: this.organizationId,
            status: "active",
            notificationStatus: "pending",
            expiresAt: { $gt: now },
          })
          .batchSize(100);

        for await (const insight of pending) {
          if ((await this.services.redisClient.get(lock)) !== token) {
            throw new Error("Insight evaluation lease lost");
          }

          try {
            logger.debug(
              {
                insightId: insight._id,
                detectorId: insight.detectorId,
                stage: "publish_notification",
              },
              "Publishing insight detection event",
            );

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
              {
                err: error,
                insightId: insight._id,
                detectorId: insight.detectorId,
              },
              "New insight notification remains pending for retry",
            );
          }
        }
      }

      await this.services.dashboardNotificationsService.publishNotification({
        type: "avo-insights-changed",
      });

      logger.debug(
        {
          event: "function.return",
          durationMs: Date.now() - startedAt,
          detectorCount: detectors.length,
        },
        "Insight evaluation finished",
      );
    } catch (error) {
      logger.error(
        {
          event: "function.error",
          err: error,
          durationMs: Date.now() - startedAt,
        },
        "Insight evaluation failed",
      );

      throw error;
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
  private feedPipeline(
    access: InsightAccess,
    options: InsightFeedOptions,
  ): Document[] {
    const user = access.user;
    if (
      !canUseAvoInsights(user) ||
      user.organizationId !== this.organizationId ||
      user.memberStatus !== "active" ||
      (!user.feesExempt &&
        !["active", "trialing"].includes(user.subscriptionStatus))
    ) {
      return [{ $match: { _id: { $exists: false } } }];
    }

    const allowedPermissions = Object.entries(teamPermissionStatements).flatMap(
      ([resource, actions]) =>
        actions.flatMap((action) =>
          meetsRequiredPermission(user, {
            resource,
            action,
          } as RequiredPermission)
            ? [`${resource}:${action}`]
            : [],
        ),
    );

    const now = new Date();
    const status =
      options.view === "resolved"
        ? { status: "resolved" }
        : options.view === "all"
          ? {
              $or: [
                { status: "active", expiresAt: { $gt: now } },
                { status: "resolved" },
              ],
            }
          : { status: "active", expiresAt: { $gt: now } };

    const conditions: Document[] = [
      { organizationId: this.organizationId },
      status,
      { $expr: { $setIsSubset: ["$appIds", [...access.accessibleAppIds]] } },
      {
        $expr: {
          $setIsSubset: [
            {
              $map: {
                input: "$permissions",
                as: "permission",
                in: {
                  $concat: [
                    "$$permission.resource",
                    ":",
                    "$$permission.action",
                  ],
                },
              },
            },
            allowedPermissions,
          ],
        },
      },
    ];

    if (user.subscriptionPlanTier === BillingPlanTier.Free) {
      conditions.push({ feature: { $nin: [...FREE_TIER_DISABLED_FEATURES] } });
      conditions.push({
        detectorId: {
          $nin: Object.entries(detectorFeatures)
            .filter(([, feature]) => FREE_TIER_DISABLED_FEATURES.has(feature))
            .map(([id]) => id),
        },
      });
    }

    if (
      !subscriptionAllowsMultipleUsers(user.availableUsers, user.feesExempt)
    ) {
      conditions.push({ detectorId: { $ne: "staff-capacity" } });
    }

    if (!hasPermission(user, "appointment", "readAll")) {
      conditions.push({
        $expr: { $setIsSubset: ["$memberIds", [user.memberId]] },
      });
    }

    if (options.memberId) {
      conditions.push({
        $or: [{ memberIds: { $size: 0 } }, { memberIds: options.memberId }],
      });
    }

    if (options.entityId) {
      conditions.push({
        entityRefs: {
          $elemMatch: {
            id: options.entityId,
            ...(options.entityType ? { type: options.entityType } : {}),
          },
        },
      });
    }

    if (options.category && options.category !== "all") {
      conditions.push({ category: options.category });
    }

    const viewFilter =
      options.view === "dismissed"
        ? { dismissed: true }
        : options.view === "snoozed"
          ? { dismissed: false, snoozedUntil: { $gt: now } }
          : options.view === "all" || options.view === "resolved"
            ? {}
            : {
                dismissed: false,
                $or: [{ snoozedUntil: null }, { snoozedUntil: { $lte: now } }],
              };

    return [
      { $match: { $and: conditions } },
      {
        $lookup: {
          from: insightCollections.preferences,
          let: { insightId: "$_id" },
          pipeline: [
            {
              $match: {
                organizationId: this.organizationId,
                memberId: user.memberId,
                $expr: { $eq: ["$insightId", "$$insightId"] },
              },
            },
            { $limit: 1 },
          ],
          as: "_preference",
        },
      },
      { $set: { _preference: { $arrayElemAt: ["$_preference", 0] } } },
      {
        $set: {
          dismissed: { $ifNull: ["$_preference.dismissed", false] },
          snoozedUntil: { $ifNull: ["$_preference.snoozedUntil", null] },
          unread: {
            $and: [
              { $eq: ["$status", "active"] },
              {
                $ne: [
                  { $ifNull: ["$_preference.readRevision", null] },
                  "$revision",
                ],
              },
            ],
          },
          stale: {
            $and: [
              { $eq: ["$status", "active"] },
              {
                $gt: [
                  { $subtract: [now, "$evaluatedAt"] },
                  { $ifNull: ["$staleAfterMs", 36 * 3600000] },
                ],
              },
            ],
          },
        },
      },
      { $unset: "_preference" },
      { $match: viewFilter },
    ];
  }

  async list(
    access: InsightAccess,
    options: InsightFeedOptions = {},
  ): Promise<InsightFeed> {
    const logger = getLoggerFactory("AvoInsights", this.organizationId)("list");
    logger.debug(
      {
        event: "function.enter",
        view: options.view,
        category: options.category,
        page: options.page,
        limit: options.limit,
      },
      "Loading insight feed",
    );

    const empty: InsightFeed = {
      groups: [],
      total: 0,
      unread: 0,
      dismissible: 0,
    };

    if (!(await this.settings()).enabled) {
      logger.debug(
        { event: "function.return", reason: "disabled" },
        "Insight feed skipped",
      );

      return empty;
    }

    const page = Math.max(1, Math.floor(options.page ?? 1));
    const limit = Math.min(100, Math.max(1, Math.floor(options.limit ?? 10)));
    const pipeline = this.feedPipeline(access, options);
    logger.debug({ page, limit }, "Querying insight feed aggregation");
    const [result] = await (
      await getDbConnection()
    )
      .collection<AvoInsight>(insightCollections.insights)
      .aggregate<{
        groups: InsightFeed["groups"];
        totals: Array<{ total: number }>;
        counts: Array<{ unread: number; dismissible: number }>;
      }>(
        [
          ...pipeline,
          {
            $facet: {
              groups: [
                { $sort: { createdAt: -1, _id: 1 } },
                {
                  $group: {
                    _id: {
                      status: "$status",
                      key: { $ifNull: ["$groupKey", "$_id"] },
                    },
                    insight: { $first: "$$ROOT" },
                    related: {
                      $push: {
                        detectorId: "$detectorId",
                        detectorLabel: "$detectorLabel",
                      },
                    },
                  },
                },
                { $sort: { "insight.createdAt": -1, "insight._id": 1 } },
                { $skip: (page - 1) * limit },
                { $limit: limit },
                {
                  $set: {
                    related: {
                      $slice: [
                        "$related",
                        1,
                        {
                          $max: [1, { $subtract: [{ $size: "$related" }, 1] }],
                        },
                      ],
                    },
                  },
                },
                {
                  $lookup: {
                    from: insightCollections.preparationJobs,
                    let: {
                      insightId: "$insight._id",
                      revision: "$insight.revision",
                    },
                    pipeline: [
                      {
                        $match: {
                          organizationId: this.organizationId,
                          $expr: {
                            $and: [
                              { $eq: ["$insightId", "$$insightId"] },
                              { $eq: ["$revision", "$$revision"] },
                            ],
                          },
                        },
                      },
                      { $sort: { createdAt: -1 } },
                      {
                        $group: {
                          _id: null,
                          latest: { $first: "$status" },
                          preparing: {
                            $max: {
                              $cond: [{ $eq: ["$status", "preparing"] }, 1, 0],
                            },
                          },
                          queued: {
                            $max: {
                              $cond: [{ $eq: ["$status", "queued"] }, 1, 0],
                            },
                          },
                        },
                      },
                    ],
                    as: "_jobs",
                  },
                },
                {
                  $set: {
                    "insight.materialStatus": {
                      $let: {
                        vars: { jobs: { $arrayElemAt: ["$_jobs", 0] } },
                        in: {
                          $switch: {
                            branches: [
                              {
                                case: { $eq: ["$$jobs.preparing", 1] },
                                then: "preparing",
                              },
                              {
                                case: { $eq: ["$$jobs.queued", 1] },
                                then: "queued",
                              },
                            ],
                            default: "$$jobs.latest",
                          },
                        },
                      },
                    },
                  },
                },
                { $project: { _id: 0, insight: 1, related: 1 } },
              ],
              totals: [
                {
                  $group: {
                    _id: {
                      status: "$status",
                      key: { $ifNull: ["$groupKey", "$_id"] },
                    },
                  },
                },
                { $count: "total" },
              ],
              counts: [
                {
                  $group: {
                    _id: null,
                    unread: { $sum: { $cond: ["$unread", 1, 0] } },
                    dismissible: { $sum: { $cond: ["$dismissed", 0, 1] } },
                  },
                },
              ],
            },
          },
        ],
        { allowDiskUse: true },
      )
      .toArray();

    return {
      groups: result?.groups ?? [],
      total: result?.totals[0]?.total ?? 0,
      unread: result?.counts[0]?.unread ?? 0,
      dismissible: result?.counts[0]?.dismissible ?? 0,
    };
  }

  async dismissFiltered(
    access: InsightAccess,
    options: InsightFeedOptions = {},
  ) {
    if (!(await this.settings()).enabled) return;

    const db = await getDbConnection();
    const cursor = db
      .collection<AvoInsight>(insightCollections.insights)
      .aggregate<{ _id: string }>([
        ...this.feedPipeline(access, options),
        { $match: { dismissed: false } },
        { $project: { _id: 1 } },
      ])
      .batchSize(200);

    const preferences = db.collection<InsightPreference>(
      insightCollections.preferences,
    );

    let operations: AnyBulkWriteOperation<InsightPreference>[] = [];
    for await (const item of cursor) {
      operations.push({
        updateOne: {
          filter: {
            organizationId: this.organizationId,
            memberId: access.user.memberId,
            insightId: item._id,
          },
          update: {
            $set: { dismissed: true },
            $setOnInsert: {
              _id: insightId(
                this.organizationId,
                access.user.memberId,
                item._id,
              ),
            },
          },
          upsert: true,
        },
      });

      if (operations.length === 200) {
        await preferences.bulkWrite(operations);
        operations = [];
      }
    }

    if (operations.length) await preferences.bulkWrite(operations);
  }
  async get(
    id: string,
    access: InsightAccess,
    revalidate = false,
    allowInactive = false,
  ) {
    const logger = getLoggerFactory("AvoInsights", this.organizationId)("get");
    logger.debug(
      { event: "function.enter", insightId: id, revalidate, allowInactive },
      "Loading insight",
    );

    if (!(await this.settings()).enabled) {
      logger.warn(
        { insightId: id, reason: "disabled" },
        "Insight request rejected",
      );

      throw new InsightPreparationRejectedError("Insights are disabled");
    }

    logger.debug({ insightId: id }, "Opening insight collection");
    const collection = (await getDbConnection()).collection<AvoInsight>(
      insightCollections.insights,
    );

    logger.debug({ insightId: id }, "Querying insight record");
    let insight = await collection.findOne({
      _id: id,
      organizationId: this.organizationId,
    });

    if (!insight || !canReadInsight(insight, access)) {
      logger.warn(
        { insightId: id, reason: "unavailable_or_inaccessible" },
        "Insight request rejected",
      );

      throw new InsightPreparationRejectedError("Insight not found");
    }

    if (revalidate) {
      logger.debug(
        { insightId: id, detectorId: insight.detectorId },
        "Revalidating insight",
      );

      await this.evaluate({
        detectorId: insight.detectorId,
        force: true,
        trigger: "revalidation",
      });

      logger.debug({ insightId: id }, "Reloading insight after revalidation");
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
    ) {
      logger.warn(
        { insightId: id, reason: "not_actionable" },
        "Insight request rejected",
      );

      throw new InsightPreparationRejectedError(
        "Insight is no longer actionable",
      );
    }

    if (revalidate && Date.now() - +insight.evaluatedAt > 30_000) {
      logger.warn(
        {
          insightId: id,
          detectorId: insight.detectorId,
          reason: "revalidation_busy",
        },
        "Insight request rejected",
      );

      throw new Error("Insight evaluation is busy; please retry");
    }

    logger.debug(
      {
        event: "function.return",
        insightId: id,
        detectorId: insight.detectorId,
        status: insight.status,
      },
      "Insight loaded",
    );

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
    materialReferences: InsightMaterialReference[] = [],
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
              materialReferences,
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
      materialReferences: (
        preference.materialSelection.materialReferences ?? []
      ).filter((ref) => allowed.includes(ref.asset as InsightAsset)),
    };
  }
  async saveMaterialSelection(
    id: string,
    revision: string,
    assets: InsightAsset[],
    brief: string,
    references: InsightMaterialReference[],
    access: InsightAccess,
  ) {
    const logger = getLoggerFactory(
      "AvoInsights",
      this.organizationId,
    )("saveMaterialSelection");

    logger.debug(
      {
        insightId: id,
        assetCount: assets.length,
        referenceCount: references.length,
      },
      "Saving insight material selection",
    );

    const insight = await this.get(id, access, true);
    const allowed = await this.allowedAssets(insight, access);
    if (
      insight.revision !== revision ||
      assets.some((asset) => !allowed.includes(asset)) ||
      references.some((ref) => !assets.includes(ref.asset as InsightAsset))
    ) {
      logger.warn(
        { insightId: id, reason: "revision_or_access_changed" },
        "Material selection rejected",
      );

      throw new Error(
        "Insight or material access changed; refresh and try again",
      );
    }

    const now = new Date();
    const preparation: InsightPreparation = {
      _id: "",
      organizationId: this.organizationId,
      insightId: id,
      revision,
      memberId: access.user.memberId,
      asset: "email",
      status: "queued",
      brief,
      createdAt: now,
      updatedAt: now,
    };

    await captureMaterialBindings(
      { service: this, access, insight, preparation },
      references,
    );

    await this.rememberMaterialSelection(id, access, assets, brief, references);
    logger.debug({ insightId: id }, "Insight material selection saved");
  }
  async emailDraft(
    preparationId: string,
    access: InsightAccess,
    revalidate = true,
  ) {
    const preparation = await (await getDbConnection())
      .collection<InsightPreparation>(insightCollections.preparations)
      .findOne({
        _id: preparationId,
        organizationId: this.organizationId,
        asset: "email",
        status: "ready",
      });

    if (!preparation) throw new Error("Prepared email not found");

    const insight = await this.get(preparation.insightId, access, revalidate);
    if (insight.revision !== preparation.revision) {
      throw new Error("Insight changed; review the current evidence");
    }

    if (!(await this.allowedAssets(insight, access)).includes("email")) {
      throw new Error("Email preparation is no longer accessible");
    }

    const logger = getLoggerFactory(
      "AvoInsights",
      this.organizationId,
    )("emailDraft");

    logger.debug(
      { preparationId, insightId: insight._id },
      "Building insight email draft",
    );

    const draft = await buildInsightEmailDraft(
      this.services,
      insight,
      preparation,
    );

    const bindings = await collectEmailBindings(
      {
        service: this,
        access,
        insight,
        preparation,
        customerId:
          insight.target.type === "customer" ||
          insight.target.type === "appointment"
            ? insight.target.customerId
            : undefined,
      },
      [draft.message.subject, draft.message.content],
      true,
    );

    const templateArguments = mergeBindingArguments(bindings);
    if (Object.keys(templateArguments).length) {
      draft.templateArguments = templateArguments;
    }

    if (bindings.length) {
      draft.bindings = bindings.map((entry) => entry.binding);
    }

    logger.debug(
      {
        preparationId,
        insightId: insight._id,
        hasDestination: !!draft.templateArguments,
      },
      "Insight email draft built",
    );

    return draft;
  }
  async selectInsightMaterial(
    id: string,
    revision: string,
    reference: InsightMaterialReference,
    brief: string,
    access: InsightAccess,
    assets: InsightAsset[],
  ) {
    const logger = getLoggerFactory(
      "AvoInsights",
      this.organizationId,
    )("selectMaterial");

    logger.debug(
      { insightId: id, provider: reference.provider, asset: reference.asset },
      "Selecting insight material",
    );

    const insight = await this.get(id, access, true);
    const allowed = await this.allowedAssets(insight, access);
    if (
      insight.revision !== revision ||
      !allowed.includes(reference.asset as InsightAsset) ||
      assets.some((asset) => !allowed.includes(asset))
    ) {
      logger.warn(
        { insightId: id, reason: "revision_or_access_changed" },
        "Insight material rejected",
      );

      throw new Error(
        "Insight or material access changed; refresh and try again",
      );
    }

    const now = new Date();
    const preparation: InsightPreparation = {
      _id: randomUUID(),
      organizationId: this.organizationId,
      insightId: id,
      revision,
      memberId: access.user.memberId,
      asset: reference.asset as InsightAsset,
      status: "ready",
      brief,
      ownerBrief: brief,
      createdAt: now,
      updatedAt: now,
      result: { id: reference.resourceId },
    };

    const provider = coreTemplateResourceProvider(
      reference.provider,
      reference.asset,
    );

    if (!provider?.describeInsightMaterial) {
      logger.warn(
        {
          insightId: id,
          provider: reference.provider,
          asset: reference.asset,
          reason: "provider_unavailable",
        },
        "Insight material rejected",
      );

      throw new Error("Insight material provider is unavailable");
    }

    const context = { services: this.services, user: access.user };
    const resolved = await resolveTemplateResourceProvider(
      provider,
      context,
      reference.resourceId,
    );

    const preparations = (
      await getDbConnection()
    ).collection<InsightPreparation>(insightCollections.preparations);

    const existing = await preparations.findOne({
      organizationId: this.organizationId,
      insightId: id,
      revision,
      asset: reference.asset as InsightAsset,
      status: "ready",
      ownerBrief: brief,
      "result.id": reference.resourceId,
      "result.data.version": resolved.version,
    });

    if (existing) {
      logger.debug(
        { insightId: id, preparationId: existing._id },
        "Existing insight material reused",
      );

      return existing;
    }

    preparation.material = (
      await this.materialDefinitions(access, insight)
    ).find((item) => item.asset === reference.asset);

    const description = await provider.describeInsightMaterial(
      context,
      reference.resourceId,
    );

    preparation.result = {
      ...preparation.result,
      ...description,
      data: { ...description.data, version: resolved.version },
    };

    await preparations.insertOne(preparation);
    logger.debug(
      { insightId: id, preparationId: preparation._id },
      "Insight material selected",
    );

    return preparation;
  }
  async prepareEmailFromTemplate(
    id: string,
    revision: string,
    templateId: string,
    access: InsightAccess,
    materialReferences: InsightMaterialReference[] = [],
  ) {
    const insight = await this.get(id, access, true);
    if (insight.revision !== revision) {
      throw new Error("Insight changed; review the current evidence");
    }

    if (!(await this.allowedAssets(insight, access)).includes("email")) {
      throw new Error("Email preparation is no longer accessible");
    }

    const template =
      await this.services.templatesService.getTemplate(templateId);

    if (!template || template.type !== "email") {
      throw new Error("Email template not found");
    }

    const content = sendEmailCommunicationRequestSchema.shape.content.parse(
      template.value,
    );

    const db = await getDbConnection();
    const now = new Date();
    const preparation: InsightPreparation = {
      _id: randomUUID(),
      organizationId: this.organizationId,
      insightId: id,
      revision,
      memberId: access.user.memberId,
      asset: "email",
      status: "ready",
      source: { type: "template", templateId },
      brief: "",
      ownerBrief: `template:${randomUUID()}`,
      createdAt: now,
      updatedAt: now,
      result: {
        id: template._id,
        editHref: `/dashboard/templates/${template._id}`,
        data: { content, settings: { subject: template.subject } },
      },
    };

    const bindingContext = {
      service: this,
      access,
      insight,
      preparation,
      customerId:
        insight.target.type === "customer" ||
        insight.target.type === "appointment"
          ? insight.target.customerId
          : undefined,
    };

    preparation.materialBindings = await captureMaterialBindings(
      bindingContext,
      materialReferences,
    );

    await collectEmailBindings(
      bindingContext,
      [template.subject, content],
      true,
    );

    await db
      .collection<InsightPreparation>(insightCollections.preparations)
      .insertOne(preparation);

    return preparation;
  }
  async setResolved(
    id: string,
    access: InsightAccess,
    revision: string,
    resolved: boolean,
  ) {
    const logger = getLoggerFactory(
      "AvoInsights",
      this.organizationId,
    )("setResolved");

    logger.debug(
      { event: "function.enter", insightId: id, resolved },
      "Updating insight resolution",
    );

    const insight = await this.get(id, access, !resolved, true);
    if (insight.revision !== revision) {
      logger.warn(
        { insightId: id, reason: "revision_changed" },
        "Insight resolution rejected",
      );

      throw new Error("Insight changed; review the current evidence");
    }

    if (resolved && insight.status === "resolved") {
      logger.debug(
        { insightId: id, reason: "already_resolved" },
        "Insight resolution unchanged",
      );

      return insight;
    }

    if (resolved && insight.status !== "active") {
      logger.warn(
        { insightId: id, reason: "inactive" },
        "Insight resolution rejected",
      );

      throw new Error("This insight is no longer active");
    }

    if (
      !resolved &&
      (!insight.manualResolution || +insight.expiresAt <= Date.now())
    ) {
      logger.warn(
        { insightId: id, reason: "cannot_reopen" },
        "Insight resolution rejected",
      );

      throw new Error("This insight cannot be reopened");
    }

    logger.debug({ insightId: id, resolved }, "Persisting insight resolution");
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

    if (!changed.matchedCount && !changed.modifiedCount) {
      logger.warn(
        { insightId: id, reason: "concurrent_change" },
        "Insight resolution rejected",
      );

      throw new Error("Insight changed; refresh and retry");
    }

    logger.debug({ insightId: id }, "Publishing insight resolution change");
    await this.services.dashboardNotificationsService.publishNotification({
      type: "avo-insights-changed",
    });

    logger.debug(
      { event: "function.return", insightId: id, resolved },
      "Insight resolution updated",
    );
  }
  async materialStatus(id: string, revision: string) {
    const jobs = (await getDbConnection()).collection<InsightPreparationJob>(
      insightCollections.preparationJobs,
    );

    const scope = {
      organizationId: this.organizationId,
      insightId: id,
      revision,
    };

    const [preparing, queued, latest] = await Promise.all([
      jobs
        .find({ ...scope, status: "preparing" }, { projection: { status: 1 } })
        .limit(1)
        .toArray(),
      jobs
        .find({ ...scope, status: "queued" }, { projection: { status: 1 } })
        .limit(1)
        .toArray(),
      jobs
        .find(scope, { projection: { status: 1, createdAt: 1 } })
        .sort({ createdAt: -1 })
        .limit(1)
        .toArray(),
    ]);

    return preparing[0]?.status ?? queued[0]?.status ?? latest[0]?.status;
  }
  private async materialCatalog(access: InsightAccess, insight?: AvoInsight) {
    const appMaterials = await insightMaterialCatalog(
      this.services,
      access.accessibleAppIds,
      insight,
    );

    const materials: InsightMaterialDefinition[] = [
      ...coreTemplateResourceProviders.flatMap(({ definition }) =>
        definition.insightLabel
          ? [
              {
                asset: definition.asset as InsightAsset,
                label:
                  definition.insightLabel as InsightMaterialDefinition["label"],
                permissions: definition.permissions,
                feature: definition.feature,
                suggestedForDetectors: definition.suggestedForDetectors,
              },
            ]
          : [],
      ),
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
        label:
          insight && getInsightEmailAction(insight) === "template"
            ? "admin.avoInsights.assets.emailTemplate"
            : "admin.avoInsights.assets.email",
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
          canUseFeature(access.user.subscriptionPlanTier, material.feature)),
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
      ...catalog.definitions
        .filter((material) =>
          material.suggestedForDetectors?.includes(insight.detectorId),
        )
        .map((material) => material.asset),
    ];

    const allowed = new Set(
      catalog.definitions.map((material) => material.asset),
    );

    return [...new Set(requested)].filter((asset) => allowed.has(asset));
  }
  async preparations(id: string, access: InsightAccess, offset = 0) {
    const insight = await this.get(id, access, false, true);
    const assets = await this.allowedAssets(insight, access);
    const items = await (
      await getDbConnection()
    )
      .collection<InsightPreparation>(insightCollections.preparations)
      .find({
        organizationId: this.organizationId,
        insightId: id,
        asset: { $in: assets },
      })
      .sort({ createdAt: -1, _id: -1 })
      .skip(Math.max(0, offset))
      .limit(26)
      .toArray();

    return { items: items.slice(0, 25), hasMore: items.length > 25 };
  }
  async preparationSummary(
    insight: AvoInsight,
    access: InsightAccess,
    brief: string,
  ) {
    const assets = await this.allowedAssets(insight, access);
    const collection = (await getDbConnection()).collection<InsightPreparation>(
      insightCollections.preparations,
    );

    const scope = {
      organizationId: this.organizationId,
      insightId: insight._id,
      revision: insight.revision,
      asset: { $in: assets },
    };

    const [readyAssets, running] = await Promise.all([
      collection.distinct("asset", {
        ...scope,
        status: "ready",
        $expr: {
          $eq: [{ $ifNull: ["$ownerBrief", "$brief"] }, { $literal: brief }],
        },
      }),
      collection.findOne(
        {
          ...scope,
          status: { $in: ["queued", "preparing"] },
          updatedAt: {
            $gt: new Date(Date.now() - INSIGHT_PREPARATION_STALE_MS),
          },
        },
        { projection: { _id: 1 } },
      ),
    ]);

    return { readyAssets, preparing: !!running };
  }
  async *iteratePreparations(id: string, access: InsightAccess) {
    const insight = await this.get(id, access, false, true);
    const assets = await this.allowedAssets(insight, access);
    const cursor = (await getDbConnection())
      .collection<InsightPreparation>(insightCollections.preparations)
      .find({
        organizationId: this.organizationId,
        insightId: id,
        asset: { $in: assets },
      })
      .sort({ createdAt: -1 })
      .batchSize(100);

    for await (const preparation of cursor) yield preparation;
  }
}
