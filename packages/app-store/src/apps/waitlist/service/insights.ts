import { getLoggerFactory } from "@hacado/logger";
import type { ConnectedAppData } from "@hacado/types/apps";
import type {
  InsightCandidate,
  InsightDetectorContext,
} from "@hacado/types/avo-insights";
import { defineInsightDetector } from "@hacado/utils/insight-facts";
import { DateTime } from "luxon";

import type {
  AppointmentEntity,
  AppointmentHistoryEntry,
} from "@hacado/types/booking";

import type { CustomerWaitlistNotificationsConfiguration } from "../../customer-waitlist-notifications/models";
import {
  includesSlotStart,
  matchingStartsInFreedWindow,
  waitlistEntryMatchesSlot,
} from "../../customer-waitlist-notifications/slot-match";
import { WaitlistRepositoryService } from "./repository-service";

type Candidate = Partial<InsightCandidate> &
  Pick<InsightCandidate, "occurrenceKey" | "facts">;

export async function findWaitlistOpportunities(
  ctx: InsightDetectorContext,
  apps: ConnectedAppData[],
): Promise<Candidate[]> {
  const logger = getLoggerFactory(
    "AvoWaitlistInsights",
    ctx.organizationId,
  )("findOpenings");

  const skipped = {
    duplicateWindow: 0,
    exclusiveOffer: 0,
    cooldown: 0,
    invalidDuration: 0,
    alreadyOffered: 0,
    noMatches: 0,
  };

  const waitlists = apps.filter(
    (a) => a.name === "waitlist" && a.status === "connected",
  );

  if (!waitlists.length) {
    logger.debug(
      { reason: "no_connected_waitlist" },
      "Waitlist openings skipped",
    );

    return [];
  }

  const notifierMetadata = apps.find(
    (a) =>
      a.name === "customer-waitlist-notifications" && a.status === "connected",
  );

  const notifierData = notifierMetadata
    ? await ctx.services.connectedAppsService.getApp(notifierMetadata._id)
    : undefined;

  const notificationConfig = notifierData?.data as
    | CustomerWaitlistNotificationsConfiguration
    | undefined;

  const notifier = notificationConfig?.notifyOnSlotOpened
    ? notifierData
    : undefined;

  logger.debug(
    { waitlistCount: waitlists.length },
    "Opening waitlist insight database",
  );

  const db = await ctx.services.connectedAppsService
    .getAppServiceProps(waitlists[0]!._id)
    .getDbConnection();

  const until = new Date(+ctx.now + 30 * 86_400_000);
  logger.debug(
    { daysAhead: 30 },
    "Querying canceled appointments for waitlist openings",
  );

  const canceled = await db
    .collection<AppointmentEntity>("appointments")
    .find({
      organizationId: ctx.organizationId,
      status: "canceled",
      dateTime: { $gt: ctx.now, $lte: until },
    })
    .limit(501)
    .toArray();

  logger.debug(
    { daysAhead: 30 },
    "Querying rescheduled appointments for waitlist openings",
  );

  const history = await db
    .collection<AppointmentHistoryEntry>("appointments-history")
    .find({
      organizationId: ctx.organizationId,
      type: "rescheduled",
      dateTime: { $gte: new Date(+ctx.now - 30 * 86_400_000) },
      "data.oldDateTime": { $gt: ctx.now, $lte: until },
    })
    .limit(501)
    .toArray();

  if (canceled.length > 500 || history.length > 500) {
    logger.error(
      {
        canceledCount: canceled.length,
        historyCount: history.length,
        limit: 500,
      },
      "Waitlist window insight limit exceeded",
    );

    throw new Error("Waitlist window insight limit exceeded");
  }

  const windows = canceled.map((a) => ({
    memberId: a.memberId,
    start: a.dateTime,
    duration: a.totalDuration,
  }));

  for (const h of history) {
    if (h.type !== "rescheduled") continue;

    const a = await ctx.services.bookingService.getAppointment(h.appointmentId);
    if (a) {
      windows.push({
        memberId: a.memberId,
        start: h.data.oldDateTime,
        duration: a.totalDuration,
      });
    }
  }

  const zone = (
    await ctx.services.configurationService.getConfiguration("general")
  ).timeZone;

  const result: Candidate[] = [];
  const members = windows.length
    ? await ctx.services.teamService.getActiveMembers()
    : [];

  const seen = new Set<string>();
  for (const app of waitlists) {
    const props = ctx.services.connectedAppsService.getAppServiceProps(app._id);
    const repo = new WaitlistRepositoryService(
      app._id,
      ctx.organizationId,
      props.getDbConnection,
      ctx.services,
    );

    for (const window of windows) {
      const key = `${app._id}:${window.memberId}:${new Date(window.start).toISOString()}:${window.duration}`;
      if (seen.has(key)) {
        skipped.duplicateWindow++;
        continue;
      }

      seen.add(key);
      logger.debug(
        { appId: app._id, memberId: window.memberId },
        "Querying waitlist entries for opening",
      );

      const entries = await repo.getWaitlistEntries({
        status: ["active"],
        memberId: window.memberId,
        limit: 1000,
      });

      if (entries.total > 1000) {
        logger.error(
          { appId: app._id, entryCount: entries.total, limit: 1000 },
          "Waitlist entry insight limit exceeded",
        );

        throw new Error("Waitlist entry insight limit exceeded");
      }

      const end = new Date(+new Date(window.start) + window.duration * 60_000);
      const exclusiveMs =
        (notificationConfig?.exclusiveAccessMinutes ?? 0) * 60_000;

      if (
        exclusiveMs &&
        entries.items.some(
          (entry) =>
            entry.lastSlotOpenedNotifiedAt &&
            +ctx.now - +new Date(entry.lastSlotOpenedNotifiedAt) <
              exclusiveMs &&
            entry.slotOpenedNotifiedStarts?.some(
              (start) =>
                +new Date(start) >= +new Date(window.start) &&
                +new Date(start) < +end,
            ),
        )
      ) {
        skipped.exclusiveOffer++;
        continue;
      }

      const availabilityByDuration = new Map<number, Date[]>();
      const matches: string[] = [];
      for (const entry of entries.items) {
        if (
          notifier &&
          entry.lastSlotOpenedNotifiedAt &&
          +ctx.now - +new Date(entry.lastSlotOpenedNotifiedAt) <
            (notificationConfig?.cooldownMinutes ?? 180) * 60_000
        ) {
          skipped.cooldown++;
          continue;
        }

        const duration = entry.duration ?? entry.service?.duration;
        if (!duration || duration > window.duration) {
          skipped.invalidDuration++;
          continue;
        }

        if (!availabilityByDuration.has(duration)) {
          logger.debug(
            { memberId: window.memberId, duration },
            "Querying availability for waitlist opening",
          );
        }

        availabilityByDuration.set(
          duration,
          await ctx.services.bookingService.getAvailability(
            duration,
            window.memberId,
            { from: new Date(window.start), to: end },
          ),
        );

        const starts = availabilityByDuration.get(duration)!;

        const eligible = matchingStartsInFreedWindow(
          starts,
          new Date(window.start),
          end,
          duration,
          entry,
          zone,
        );

        for (const start of eligible) {
          if (
            includesSlotStart(entry.slotOpenedNotifiedStarts, start) ||
            (await repo.customerHasNotifiedSlotStart({
              customerId: entry.customerId,
              memberId: window.memberId,
              slotStart: start,
            }))
          ) {
            skipped.alreadyOffered++;
            continue;
          }

          if (
            await ctx.services.bookingService.verifyTimeAvailability(
              start,
              duration,
              window.memberId,
            )
          ) {
            matches.push(entry._id);
            break;
          }
        }
      }

      if (!matches.length) {
        skipped.noMatches++;
        continue;
      }

      result.push({
        occurrenceKey: key,
        target: { type: "member", memberId: window.memberId },
        priority: "high",
        facts: {
          matches: {
            value: matches.length,
            label: "app_waitlist_admin.insights.facts.matches",
            format: "number",
          },
          date: {
            value: new Date(window.start).toISOString(),
            label: "app_waitlist_admin.insights.facts.date",
            format: "datetime",
          },
          windowStart: {
            value: new Date(window.start).toISOString(),
            isVisible: false,
          },
          windowEnd: {
            value: end.toISOString(),
            label: "app_waitlist_admin.insights.facts.windowEnd",
            format: "datetime",
          },
          member: {
            value:
              members.find((member) => member._id === window.memberId)?.name ??
              "",
            label: "app_waitlist_admin.insights.facts.member",
            format: "text",
          },
          duration: {
            value: window.duration,
            label: "app_waitlist_admin.insights.facts.duration",
            format: "number",
          },
          memberId: { value: window.memberId, isVisible: false },
          notifierId: { value: notifier?._id ?? "", isVisible: false },
        },
        memberIds: [window.memberId],
        appIds: [app._id, ...(notifier ? [notifier._id] : [])],
        feature: "waitlist",
        entityRefs: matches.map((id) => ({ type: "waitlist", id })),
        expiresAt: new Date(window.start),
        actions: [
          {
            id: "review",
            kind: "link",
            href: `/dashboard?activeTab=waitlist&member=${window.memberId}`,
          },
          ...(notifier
            ? [
                {
                  id: "offer",
                  kind: "app" as const,
                  appId: notifier._id,
                  appActionId: "offer-opened-slot",
                  label:
                    "app_customer-waitlist-notifications_admin.insights.offer",
                  permissions: [
                    {
                      resource: "communication" as const,
                      action: "send" as const,
                    },
                  ],
                },
              ]
            : []),
        ],
      });
    }
  }

  logger.debug(
    {
      windowCount: windows.length,
      waitlistCount: waitlists.length,
      candidateCount: result.length,
      skipped,
    },
    "Waitlist opening eligibility checked",
  );

  return result;
}

export async function findWaitlistDemand(
  ctx: InsightDetectorContext,
  app: ConnectedAppData,
): Promise<Candidate[]> {
  const logger = getLoggerFactory(
    "AvoWaitlistInsights",
    ctx.organizationId,
  )("findDemand");

  const skipped = {
    incompleteEntry: 0,
    outsideWindow: 0,
    belowThreshold: 0,
    matchingSlot: 0,
  };

  if (app.name !== "waitlist" || app.status !== "connected") {
    logger.debug(
      { appId: app._id, reason: "app_unavailable" },
      "Waitlist demand skipped",
    );

    return [];
  }

  const props = ctx.services.connectedAppsService.getAppServiceProps(app._id);
  const repo = new WaitlistRepositoryService(
    app._id,
    ctx.organizationId,
    props.getDbConnection,
    ctx.services,
  );

  logger.debug(
    { appId: app._id, stage: "load_entries" },
    "Querying active waitlist entries for demand",
  );

  const entries = await repo.getWaitlistEntries({
    status: ["active"],
    limit: 1000,
  });

  if (entries.total > 1000) {
    logger.error(
      { appId: app._id, entryCount: entries.total, limit: 1000 },
      "Waitlist demand insight limit exceeded",
    );

    throw new Error("Waitlist demand insight limit exceeded");
  }

  const zone = (
    await ctx.services.configurationService.getConfiguration("general")
  ).timeZone;

  const end = new Date(+ctx.now + 7 * 86_400_000);
  const groups = new Map<string, typeof entries.items>();
  for (const entry of entries.items) {
    if (!entry.optionId || !entry.memberId || !entry.service?.name) {
      skipped.incompleteEntry++;
      continue;
    }

    const dates = entry.dates ?? [];
    if (
      !entry.asSoonAsPossible &&
      !dates.some(
        (d) =>
          d.date >= DateTime.fromJSDate(ctx.now, { zone }).toISODate()! &&
          d.date <= DateTime.fromJSDate(end, { zone }).toISODate()!,
      )
    ) {
      skipped.outsideWindow++;
      continue;
    }

    const group = groups.get(entry.optionId) ?? [];
    group.push(entry);
    groups.set(entry.optionId, group);
  }

  const cache = new Map<string, Date[]>();
  const result: Candidate[] = [];
  for (const [optionId, group] of groups) {
    if (group.length < 3) {
      skipped.belowThreshold++;
      continue;
    }

    let hasMatch = false;
    for (const entry of group) {
      const duration = entry.duration ?? entry.service?.duration;
      if (!duration || !Number.isFinite(duration) || duration <= 0) {
        logger.error(
          { appId: app._id, reason: "invalid_duration" },
          "Waitlist entry has no usable duration",
        );

        throw new Error("Waitlist entry has no usable duration");
      }

      const key = `${entry.memberId}:${duration}`;
      if (!cache.has(key)) {
        if (cache.size >= 1000) {
          logger.error(
            { appId: app._id, limit: 1000 },
            "Waitlist demand availability limit exceeded",
          );

          throw new Error("Waitlist demand availability limit exceeded");
        }

        logger.debug(
          { appId: app._id, memberId: entry.memberId, duration },
          "Querying availability for waitlist demand",
        );

        cache.set(
          key,
          await ctx.services.bookingService.getAvailability(
            duration,
            entry.memberId,
            { from: ctx.now, to: end },
          ),
        );
      }

      if (
        cache
          .get(key)!
          .some(
            (slot) =>
              +slot >= +ctx.now &&
              +slot + duration * 60_000 <= +end &&
              waitlistEntryMatchesSlot(entry, slot, zone),
          )
      ) {
        hasMatch = true;
        break;
      }
    }

    if (hasMatch) {
      skipped.matchingSlot++;
      continue;
    }

    result.push({
      occurrenceKey: `${app._id}:${optionId}`,
      facts: {
        service: {
          value: group[0]!.service.name,
          label: "app_waitlist_admin.insights.facts.service",
          format: "text",
        },
        matches: {
          value: group.length,
          label: "app_waitlist_admin.insights.facts.demand",
          format: "number",
        },
      },
      memberIds: [...new Set(group.map((entry) => entry.memberId))],
      appIds: [app._id],
      feature: "waitlist",
      entityRefs: group.map((entry) => ({
        type: "waitlist" as const,
        id: entry._id,
      })),
      actions: [
        { id: "review", kind: "link", href: "/dashboard?activeTab=waitlist" },
        { id: "calendar", kind: "link", href: "/dashboard?activeTab=calendar" },
      ],
    });
  }

  logger.debug(
    {
      appId: app._id,
      entryCount: entries.items.length,
      serviceCount: groups.size,
      candidateCount: result.length,
      availabilityQueryCount: cache.size,
      skipped,
    },
    "Waitlist demand eligibility checked",
  );

  return result;
}

export function waitlistInsightDetectors(app: ConnectedAppData) {
  return [
    defineInsightDetector({
      id: "waitlist",
      label: "app_waitlist_admin.insights.availableSlot",
      notifications: {
        dashboard: {
          title: { key: "app_waitlist_admin.insights.availableSlot" },
          message: { key: "app_waitlist_admin.insights.detectedDescription" },
        },
        push: {
          title: { key: "app_waitlist_admin.insights.availableSlot" },
          message: { key: "app_waitlist_admin.insights.detectedDescription" },
        },
        email: {
          title: { key: "app_waitlist_admin.insights.availableSlot" },
          message: { key: "app_waitlist_admin.insights.detectedDescription" },
        },
      },
      category: "scheduling",
      cadence: "interval",
      feature: "waitlist",
      events: ["appointment.*", "schedule.changed", "waitlist.*", "app.*"],
      async detect(ctx) {
        const apps = await ctx.services.connectedAppsService.getApps();
        return findWaitlistOpportunities(
          ctx,
          apps.filter((a) => a.name !== "waitlist" || a._id === app._id),
        );
      },
    }),
    defineInsightDetector({
      id: "waitlist-demand",
      label: "app_waitlist_admin.insights.demandTitle",
      notifications: {
        dashboard: {
          title: { key: "app_waitlist_admin.insights.demandTitle" },
          message: { key: "app_waitlist_admin.insights.demandDescription" },
        },
        push: {
          title: { key: "app_waitlist_admin.insights.demandTitle" },
          message: { key: "app_waitlist_admin.insights.demandDescription" },
        },
        email: {
          title: { key: "app_waitlist_admin.insights.demandTitle" },
          message: { key: "app_waitlist_admin.insights.demandDescription" },
        },
      },
      category: "scheduling",
      cadence: "daily",
      feature: "waitlist",
      events: ["appointment.*", "schedule.changed", "waitlist.*", "app.*"],
      async detect(ctx) {
        return findWaitlistDemand(ctx, app);
      },
    }),
  ];
}
