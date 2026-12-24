"use client";

import { authClient } from "@/app/auth-client";
import {
  playAvoNotificationSound,
  prepareAvoNotificationSound,
} from "@/components/admin/avo/notification-sound";
import { useAvoStore } from "@/components/admin/avo/store";
import {
  emitAvoTaskReconnect,
  emitAvoTaskUpdate,
  openAvoTask,
} from "@/components/admin/avo/task-updates";
import {
  useActivityFeedStore,
  useNotificationsStore,
} from "@/notifications/store";
import { BASE_ADMIN_API_URL } from "@hacado/api-sdk/admin/utils";
import { useI18n, useLocale } from "@hacado/i18n/client";
import {
  DASHBOARD_BADGE_EVENT,
  DashboardBadgeUpdate,
  DashboardNotification,
} from "@hacado/types/apps";
import type { SessionUser } from "@hacado/types/users";
import { resolvedI18nText } from "@hacado/ui-admin/hooks";
import { applyDashboardBadgeUpdate } from "@hacado/ui-admin/notifications";
import { Badge } from "@hacado/ui/badge";
import { cn } from "@hacado/ui/cn";
import { useCurrency, useTimeZone } from "@hacado/ui/context";
import { toast } from "@hacado/ui/sonner";
import { useRouter } from "next/navigation";
import React from "react";

export function useHasDashboardNotifications(
  keys: Array<string | undefined>,
): boolean {
  const { badges } = useNotificationsStore();
  return keys.some((key) => {
    if (!key) {
      return false;
    }

    const count = badges[key];
    return typeof count === "number" && count > 0;
  });
}

export const DashboardNotificationsBadge: React.FC<{
  notificationsCountKey?: string;
  notificationKeys?: Array<string | undefined>;
  className?: string;
}> = ({ notificationsCountKey, notificationKeys, className }) => {
  const { badges } = useNotificationsStore();
  const keys = notificationKeys ?? [notificationsCountKey];
  const count = keys.reduce((sum, key) => {
    if (!key) return sum;

    const value = badges[key];
    return sum + (typeof value === "number" ? value : 0);
  }, 0);

  if (count <= 0) {
    return null;
  }

  return (
    <Badge
      variant="default"
      className={cn("ml-auto shrink-0 px-1.5 py-0 text-[12px]", className)}
    >
      {count > 9 ? "9+" : count}
    </Badge>
  );
};

export const NotificationsToastStream: React.FC = () => {
  const { setBadges } = useNotificationsStore();
  const { addPreviews } = useActivityFeedStore();
  const { data: session } = authClient.useSession();

  const timeZone = useTimeZone();
  const locale = useLocale();
  const currency = useCurrency();
  const router = useRouter();
  const t = useI18n();

  const lastDate = React.useRef<Date | undefined>(undefined);

  React.useEffect(() => prepareAvoNotificationSound(), []);

  // when session updates, we need to remember last member id to avoid unnecessary re-renders
  const memberId = React.useRef<string>("");
  const sessionUser = session?.user as SessionUser | undefined;
  if (sessionUser?.memberId) {
    memberId.current = sessionUser.memberId;
  }

  React.useEffect(() => {
    const onDashboardBadge = (event: Event) => {
      const detail = (event as CustomEvent<DashboardBadgeUpdate>).detail;
      if (!detail?.key) {
        return;
      }

      setBadges((prev) => applyDashboardBadgeUpdate(prev, detail));
    };

    window.addEventListener(DASHBOARD_BADGE_EVENT, onDashboardBadge);

    return () => {
      window.removeEventListener(DASHBOARD_BADGE_EVENT, onDashboardBadge);
    };
  }, [setBadges]);

  React.useEffect(() => {
    if (!memberId.current) {
      return;
    }

    const tabId = crypto.randomUUID();
    const params = new URLSearchParams({
      avoTabId: tabId,
      avoVisible: document.visibilityState === "visible" ? "1" : "0",
      avoOpen: useAvoStore.getState().open ? "1" : "0",
    });

    if (lastDate.current) params.set("date", lastDate.current.toISOString());
    let ready = false;
    const reportPresence = (
      visible = document.visibilityState === "visible",
      avoOpen = useAvoStore.getState().open,
    ) => {
      if (!ready) return;

      void fetch("/api/avo/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          tabId,
          visible,
          avoOpen,
        }),
      }).catch(() => undefined);
    };

    const onVisibility = () => reportPresence();
    const onPageHide = () => reportPresence(false, false);
    const unsubscribeAvo = useAvoStore.subscribe((state, previous) => {
      if (state.open !== previous.open) reportPresence();
    });

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);

    // Create an EventSource to listen to SSE events
    const eventSource = new EventSource(
      `${BASE_ADMIN_API_URL}/notifications?${params}`,
    );

    eventSource.onopen = () => {
      lastDate.current = new Date();
    };

    eventSource.addEventListener("avo-ready", () => {
      ready = true;
      reportPresence();
      emitAvoTaskReconnect();
    });

    eventSource.addEventListener("avo-task-update", (event) => {
      try {
        const update = JSON.parse((event as MessageEvent).data);
        emitAvoTaskUpdate(update);
        playAvoNotificationSound(update);
      } catch {
        /* Ignore malformed events. */
      }
    });

    // Handle incoming messages
    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data) as DashboardNotification;
      if (data.type === "avo-task-changed" && data.toast?.action?.href) {
        const taskId = new URL(
          data.toast.action.href,
          window.location.origin,
        ).searchParams.get("avoTask");

        if (taskId) emitAvoTaskUpdate({ taskId, resync: true });
      }

      if (data.type === "avo-insights-changed") {
        window.dispatchEvent(new Event("avo-insights-changed"));
      }

      if (data.badges) {
        setBadges((prev) => {
          return (
            data.badges?.reduce((acc, badge) => {
              acc[badge.key] = badge.count;
              return acc;
            }, prev) || prev
          );
        });
      }

      if (data.incrementBadgeKey) {
        setBadges((prev) =>
          applyDashboardBadgeUpdate(prev, {
            key: data.incrementBadgeKey!,
            increment: 1,
          }),
        );
      }

      if (data.activityFeed?.preview) {
        addPreviews(
          data.activityFeed.preview,
          memberId.current,
          data.activityFeed.highestSeverity,
        );
      }

      if (data.toast) {
        const method =
          typeof toast[data.toast.type] === "function"
            ? toast[data.toast.type]
            : toast;

        method(
          resolvedI18nText(data.toast.title, t, timeZone, locale, currency),
          {
            description: resolvedI18nText(
              data.toast.message,
              t,
              timeZone,
              locale,
              currency,
            ),
            action: data.toast.action
              ? {
                  label: resolvedI18nText(
                    data.toast.action.label,
                    t,
                    timeZone,
                    locale,
                    currency,
                  ),
                  onClick: () => {
                    if (data.type === "avo-task-changed") {
                      const taskId = new URL(
                        data.toast!.action!.href,
                        window.location.origin,
                      ).searchParams.get("avoTask");

                      if (taskId) openAvoTask(taskId);
                    } else {
                      router.push(data.toast!.action!.href);
                    }
                  },
                }
              : undefined,
          },
        );
      }
    };

    // Handle errors
    eventSource.onerror = () => {
      ready = false;
      console.error("Error connecting to SSE server.");
    };

    // Cleanup on unmount
    return () => {
      reportPresence(false, false);
      ready = false;
      unsubscribeAvo();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      eventSource.close();
    };
  }, [
    t,
    setBadges,
    addPreviews,
    router,
    memberId.current,
    timeZone,
    currency,
    locale,
  ]);

  return null;
};
