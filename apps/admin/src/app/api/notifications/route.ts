import {
  getOrganizationId,
  getServicesContainer,
  getSession,
} from "@/app/utils";
import {
  refreshAvoPresence,
  updateAvoPresence,
} from "@hacado/avo-runtime/presence";
import { avoTaskChannel } from "@hacado/avo-runtime/task-events";
import type { BaseAllKeys } from "@hacado/i18n/keys";

import { getLoggerFactory } from "@hacado/logger";
import {
  getDashboardNotificationRealtimeBroker,
  getRedisClient,
} from "@hacado/services/bullmq";
import {
  DashboardNotification,
  IDashboardNotifierApp,
} from "@hacado/types/apps";
import type { SessionUser } from "@hacado/types/users";
import {
  canReadActivity,
  canReadSyncedPayments,
  canUpdateAppointments,
  resolveUpdatableAppointmentMemberId,
} from "@hacado/utils/permissions";
import { DateTime } from "luxon";
import { NextRequest } from "next/server";
import { v4 } from "uuid";

const getActivityFeedNotifications = async (memberId: string) => {
  const servicesContainer = await getServicesContainer();

  const [preview, highestSeverity] = await Promise.all([
    servicesContainer.activityService.getActivityPreview(3),
    servicesContainer.activityService.getHighestSeveritySinceLastRead(memberId),
  ]);

  return {
    type: "activity-feed",
    activityFeed: { preview, highestSeverity },
  } satisfies DashboardNotification;
};

const getPendingAppointmentsNotifications = async (
  user: SessionUser,
  date?: Date,
) => {
  if (!canUpdateAppointments(user)) {
    return {
      type: "pending-appointments",
      badges: [
        {
          key: "pending_appointments",
          count: 0,
        },
      ],
    } satisfies DashboardNotification;
  }

  const servicesContainer = await getServicesContainer();
  const memberId = resolveUpdatableAppointmentMemberId(user);
  const { totalCount, newCount } =
    await servicesContainer.bookingService.getPendingAppointmentsCount(
      new Date(),
      date,
      memberId,
    );

  return {
    type: "pending-appointments",
    badges: [
      {
        key: "pending_appointments",
        count: totalCount,
      },
    ],
    toast:
      newCount > 0
        ? {
            type: "info",
            title: {
              key: "admin.dashboard.appointments.pendingToast" satisfies BaseAllKeys,
              args: {
                count: newCount,
              },
            },
            message: {
              key: "admin.dashboard.appointments.pendingToastMessage" satisfies BaseAllKeys,
              args: {
                count: newCount,
              },
            },
            action: {
              label: {
                key: "admin.dashboard.appointments.view" satisfies BaseAllKeys,
              },
              href: `/dashboard?activeTab=appointments&key=${Date.now()}`,
            },
          }
        : undefined,
  } satisfies DashboardNotification;
};

const getSyncedPaymentsReviewNotifications = async () => {
  const servicesContainer = await getServicesContainer();
  const count =
    await servicesContainer.syncedPaymentsService.getReviewQueueCount();

  return {
    type: "synced-payments-review",
    badges: [
      {
        key: "synced_payments_review",
        count,
      },
    ],
  } satisfies DashboardNotification;
};

/**
 * @openapi
 * tags:
 *   - Notifications
 * summary: Stream dashboard notifications
 * description: Returns a server-sent event stream with initial and subsequent dashboard notifications visible to the current member. Each event's data is a JSON notification object; app-provided notification types may vary.
 * parameters:
 *   - name: date
 *     in: query
 *     schema:
 *       type: string
 *       format: date-time
 *     description: Optional ISO timestamp used when calculating initial notifications.
 * responses:
 *   "200":
 *     description: Notification event stream.
 *     content:
 *       text/event-stream:
 *         schema:
 *           type: string
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/notifications")("GET");
  const servicesContainer = await getServicesContainer();
  const organizationId = await getOrganizationId();

  const session = await getSession();
  const memberId = session.user.memberId;

  logger.debug("Starting notifications SSE stream");

  const encoder = new TextEncoder();

  let lastDate: Date | undefined = undefined;
  const paramsDateStr = request.nextUrl.searchParams.get("date");
  if (paramsDateStr) {
    const paramsDate = DateTime.fromISO(paramsDateStr);
    if (paramsDate.isValid) {
      lastDate = paramsDate.toJSDate();
    }
  }

  const fn = async (
    callback: (notifications: DashboardNotification[]) => void,
  ) => {
    logger.debug("Getting pending appointments notifications");
    const count = await getPendingAppointmentsNotifications(
      session.user,
      lastDate,
    );

    const syncedPaymentsReview = canReadSyncedPayments(session.user)
      ? await getSyncedPaymentsReviewNotifications()
      : undefined;

    const activityFeed = canReadActivity(session.user)
      ? await getActivityFeedNotifications(memberId)
      : undefined;

    let notifications: DashboardNotification[] = [
      count,
      ...(syncedPaymentsReview ? [syncedPaymentsReview] : []),
      ...(activityFeed ? [activityFeed] : []),
    ];

    logger.debug("Invoking dashboard notifier apps");
    const results =
      await servicesContainer.connectedAppsService.invokeAppsByScope<
        IDashboardNotifierApp,
        DashboardNotification[]
      >(
        "dashboard-notifier",
        async (app, service) => {
          return await service.getInitialNotifications(app, memberId, lastDate);
        },
        {
          concurrencyLimit: 10,
          ignoreErrors: true,
        },
      );

    const filteredResults = results
      .filter(Boolean)
      .flat()
      .filter((n) => !!n);

    notifications.push(...filteredResults);

    logger.debug({ notifications }, "Retrieved notifications");

    lastDate = new Date();

    callback(notifications);
  };

  const broker = getDashboardNotificationRealtimeBroker();

  const tabId = request.nextUrl.searchParams.get("avoTabId");
  const validTab = tabId && /^[a-zA-Z0-9-]{1,100}$/.test(tabId) ? tabId : null;
  const owner =
    session.user.id && session.user.organizationId === organizationId
      ? { organizationId, userId: session.user.id }
      : null;

  const subscriber = owner ? getRedisClient().duplicate() : null;
  let cleanup = () => {};
  const customReadable = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let heartbeat: ReturnType<typeof setInterval> | undefined;
      const send = (message: string) => {
        if (closed) return;

        try {
          controller.enqueue(encoder.encode(message));
        } catch {
          cleanup();
        }
      };

      const client = {
        id: v4(),
        organizationId,
        memberId: session.user.memberId,
        role: session.user.role,
        send: (data: DashboardNotification) =>
          send(`data: ${JSON.stringify(data)}\n\n`),
      };

      cleanup = () => {
        if (closed) return;

        closed = true;
        if (heartbeat) clearInterval(heartbeat);
        request.signal.removeEventListener("abort", cleanup);
        broker.unregisterClient(organizationId, client);
        subscriber?.disconnect();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      broker.registerClient(organizationId, client);
      request.signal.addEventListener("abort", cleanup, { once: true });
      if (request.signal.aborted) {
        cleanup();
        return;
      }

      void fn((notifications) =>
        notifications.forEach((notification) =>
          send(`data: ${JSON.stringify(notification)}\n\n`),
        ),
      ).catch((error) =>
        logger.warn({ err: error }, "Could not load initial notifications"),
      );

      void (async () => {
        if (owner && subscriber) {
          const channel = avoTaskChannel(owner);
          subscriber.on("message", (received, message) => {
            if (received === channel) {
              send(`event: avo-task-update\ndata: ${message}\n\n`);
            }
          });

          subscriber.on("error", cleanup);
          await subscriber.subscribe(channel);
          if (closed) return;

          if (validTab) {
            await updateAvoPresence(
              owner,
              validTab,
              request.nextUrl.searchParams.get("avoVisible") === "1",
              request.nextUrl.searchParams.get("avoOpen") === "1",
            );
          }
        }

        if (closed) return;

        send("event: avo-ready\ndata: {}\n\n");
        heartbeat = setInterval(() => {
          send(": heartbeat\n\n");
          if (owner && validTab) {
            void refreshAvoPresence(owner, validTab).catch((error) =>
              logger.warn({ err: error }, "Could not renew Avo presence"),
            );
          }
        }, 15_000);
      })().catch((error) => {
        logger.warn({ err: error }, "Could not start Avo notification stream");
        cleanup();
      });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(customReadable, {
    headers: {
      Connection: "keep-alive",
      "Content-Encoding": "none",
      "Cache-Control": "private, no-cache, no-transform",
      "Content-Type": "text/event-stream; charset=utf-8",
      "X-Accel-Buffering": "no",
    },
  });
}
