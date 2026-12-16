import type { ConnectedAppData } from "@hacado/types/apps";
import type {
  InsightCandidate,
  InsightDetectorContext,
} from "@hacado/types/avo-insights";
import { defineInsightDetector } from "@hacado/utils/insight-facts";

import type {
  AppointmentEntity,
  AppointmentHistoryEntry,
} from "@hacado/types/booking";

import type { CustomerWaitlistNotificationsConfiguration } from "../../customer-waitlist-notifications/models";
import {
  includesSlotStart,
  matchingStartsInFreedWindow,
} from "../../customer-waitlist-notifications/slot-match";
import { WaitlistRepositoryService } from "./repository-service";

type Candidate = Partial<InsightCandidate> &
  Pick<InsightCandidate, "occurrenceKey" | "facts">;

export async function findWaitlistOpportunities(
  ctx: InsightDetectorContext,
  apps: ConnectedAppData[],
): Promise<Candidate[]> {
  const waitlists = apps.filter(
    (a) => a.name === "waitlist" && a.status === "connected",
  );

  if (!waitlists.length) return [];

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

  const db = await ctx.services.connectedAppsService
    .getAppServiceProps(waitlists[0]!._id)
    .getDbConnection();

  const until = new Date(+ctx.now + 30 * 86_400_000);
  const canceled = await db
    .collection<AppointmentEntity>("appointments")
    .find({
      organizationId: ctx.organizationId,
      status: "canceled",
      dateTime: { $gt: ctx.now, $lte: until },
    })
    .limit(501)
    .toArray();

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

  if (canceled.length > 500 || history.length > 500)
    throw new Error("Waitlist window insight limit exceeded");

  const windows = canceled.map((a) => ({
    memberId: a.memberId,
    start: a.dateTime,
    duration: a.totalDuration,
  }));

  for (const h of history) {
    if (h.type !== "rescheduled") continue;

    const a = await ctx.services.bookingService.getAppointment(h.appointmentId);
    if (a)
      windows.push({
        memberId: a.memberId,
        start: h.data.oldDateTime,
        duration: a.totalDuration,
      });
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
      if (seen.has(key)) continue;

      seen.add(key);
      const entries = await repo.getWaitlistEntries({
        status: ["active"],
        memberId: window.memberId,
        limit: 1000,
      });

      if (entries.total > 1000)
        throw new Error("Waitlist entry insight limit exceeded");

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
      )
        continue;

      const availabilityByDuration = new Map<number, Date[]>();
      const matches: string[] = [];
      for (const entry of entries.items) {
        if (
          notifier &&
          entry.lastSlotOpenedNotifiedAt &&
          +ctx.now - +new Date(entry.lastSlotOpenedNotifiedAt) <
            (notificationConfig?.cooldownMinutes ?? 180) * 60_000
        )
          continue;

        const duration = entry.duration ?? entry.service?.duration;
        if (!duration || duration > window.duration) continue;

        if (!availabilityByDuration.has(duration))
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
          )
            continue;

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

      if (!matches.length) continue;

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
  ];
}
