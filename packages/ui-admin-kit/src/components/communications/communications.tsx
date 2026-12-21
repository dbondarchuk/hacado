"use client";

import { communicationLogsApi } from "@hacado/api-sdk/admin/communication-logs";
import { useI18n, useLocale } from "@hacado/i18n/client";
import {
  CommunicationChannel,
  CommunicationDirection,
  CommunicationLog,
  CommunicationLogStatus,
} from "@hacado/types/communication";
import { useAuth } from "@hacado/ui-admin/context";
import {
  MobileRowCard,
  TableToolbarActionLabel,
} from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { useTimeZone } from "@hacado/ui/context";
import { useIsMobile } from "@hacado/ui/hooks";
import { Skeleton } from "@hacado/ui/skeleton";
import { toast } from "@hacado/ui/sonner";
import {
  TooltipResponsive,
  TooltipResponsiveContent,
  TooltipResponsiveTrigger,
} from "@hacado/ui/tooltip-responsive";
import { hasPermission } from "@hacado/utils/permissions";
import { Braces, Mail, MailQuestion, MessageSquare, Send } from "lucide-react";
import { DateTime } from "luxon";
import { useRouter } from "next/navigation";
import React from "react";
import { useInView } from "react-intersection-observer";
import { TabEmptyState } from "../page/tab-empty-state";
import { CommunicationLogPayloadDialog } from "./communication-log-payload-dialog";
import { SendCommunicationDialog } from "./send-message-dialog";

const statusLabel: Record<
  CommunicationLogStatus,
  | "communications.status.preparing"
  | "communications.status.sending"
  | "communications.status.sent"
  | "communications.status.received"
  | "communications.status.failed"
  | "communications.status.skipped"
  | "communications.status.noConsent"
  | "communications.status.optedOut"
> = {
  preparing: "communications.status.preparing",
  sending: "communications.status.sending",
  sent: "communications.status.sent",
  received: "communications.status.received",
  failed: "communications.status.failed",
  skipped: "communications.status.skipped",
  noConsent: "communications.status.noConsent",
  optedOut: "communications.status.optedOut",
};

const statusesWithReason = new Set<CommunicationLogStatus>([
  "failed",
  "skipped",
  "noConsent",
  "optedOut",
]);

function ChannelIcon({ channel }: { channel: CommunicationChannel }) {
  if (channel === "email") {
    return <Mail className="size-4 shrink-0 text-muted-foreground" />;
  }

  if (channel === "text-message") {
    return <MessageSquare className="size-4 shrink-0 text-muted-foreground" />;
  }

  return <MailQuestion className="size-4 shrink-0 text-muted-foreground" />;
}

const CommunicationEntry: React.FC<{ entry: CommunicationLog }> = ({
  entry,
}) => {
  const tAdmin = useI18n("admin");
  const t = useI18n();
  const locale = useLocale();
  const timeZone = useTimeZone();
  let dateTime = DateTime.fromJSDate(entry.dateTime).setZone(timeZone);

  if (!dateTime.isValid) {
    dateTime = DateTime.invalid("invalid");
  }

  const dateLabel = dateTime.isValid
    ? dateTime.toLocaleString(DateTime.DATE_MED, { locale })
    : "-";

  const timeLabel = dateTime.isValid
    ? dateTime.toLocaleString(DateTime.TIME_SIMPLE, { locale })
    : "";

  const subject =
    entry.subject?.trim() ||
    t(
      typeof entry.handledBy === "string"
        ? entry.handledBy
        : entry.handledBy.key,
      typeof entry.handledBy === "object" && entry.handledBy.args
        ? entry.handledBy.args
        : undefined,
    );

  const reason = !entry.reason
    ? null
    : typeof entry.reason === "string"
      ? t.has(entry.reason as never)
        ? t(entry.reason as never)
        : entry.reason
      : t(entry.reason.key, entry.reason.args);

  const handler = t(
    typeof entry.handledBy === "object" ? entry.handledBy.key : entry.handledBy,
    typeof entry.handledBy === "object" && entry.handledBy.args
      ? entry.handledBy.args
      : undefined,
  );

  const channelLabel = tAdmin(`common.labels.channel.${entry.channel}`);
  const participantTypeLabel = tAdmin(
    `common.labels.participantType.${entry.participantType}`,
  );

  const destination = entry.participant?.trim() || "—";
  const done = entry.retriesDone ?? 0;
  const left = entry.retriesLeft ?? 0;
  const statusText =
    entry.status === "failed"
      ? left > 0
        ? tAdmin("communications.status.failedWithRetries", {
            done,
            max: done + left,
          })
        : tAdmin("communications.status.failedFinal")
      : tAdmin(statusLabel[entry.status]);

  const dateTimeLabel =
    dateTime.isValid && timeLabel
      ? tAdmin.rich("communications.mobile.dateTime", {
          date: dateLabel,
          time: timeLabel,
          strong: (chunks: React.ReactNode) => (
            <span className="font-semibold text-foreground">{chunks}</span>
          ),
        })
      : dateLabel;

  const preview = entry.preview ?? "";
  const isMobile = useIsMobile();
  const [dataOpen, setDataOpen] = React.useState(false);
  const viewDataLabel = tAdmin("communications.viewData");
  const viewMoreButton = (
    <CommunicationLogPayloadDialog
      logId={entry._id}
      channel={entry.channel}
      mode="body"
      title={tAdmin("communications.logContent")}
      trigger={
        <Button
          variant="link-dashed"
          size="sm"
          className="h-auto px-0 py-0 text-sm text-muted-foreground hover:text-foreground"
        >
          {tAdmin("communications.viewMore")}
        </Button>
      }
    />
  );

  return (
    <>
      {entry.hasPayloadData ? (
        <CommunicationLogPayloadDialog
          logId={entry._id}
          channel={entry.channel}
          mode="data"
          title={tAdmin("communications.logData")}
          open={dataOpen}
          onOpenChange={setDataOpen}
        />
      ) : null}
      <MobileRowCard
        title={
          <span className="flex min-w-0 items-center gap-2">
            <ChannelIcon channel={entry.channel} />
            <span className="truncate">{subject}</span>
          </span>
        }
        status={
          <Badge
            variant={entry.status === "failed" ? "destructive" : "outline"}
            size="sm"
          >
            {statusText}
          </Badge>
        }
        footer={
          <>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm text-muted-foreground">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="shrink-0">{participantTypeLabel}</span>
                <span className="shrink-0 text-muted-foreground/50">·</span>
                <span className="shrink-0">{channelLabel}</span>
              </div>
              <TooltipResponsive>
                <TooltipResponsiveTrigger className="min-w-0 self-start">
                  <span className="block max-w-full truncate underline decoration-dashed underline-offset-2 cursor-help">
                    {destination}
                  </span>
                </TooltipResponsiveTrigger>
                <TooltipResponsiveContent side={isMobile ? "bottom" : "top"}>
                  {destination}
                </TooltipResponsiveContent>
              </TooltipResponsive>
              <TooltipResponsive>
                <TooltipResponsiveTrigger className="min-w-0 self-start">
                  <span className="block max-w-full truncate underline decoration-dashed underline-offset-2 cursor-help">
                    {handler}
                  </span>
                </TooltipResponsiveTrigger>
                <TooltipResponsiveContent side={isMobile ? "bottom" : "top"}>
                  {handler}
                </TooltipResponsiveContent>
              </TooltipResponsive>
              {statusesWithReason.has(entry.status) && reason ? (
                <div
                  className={
                    entry.status === "failed"
                      ? "line-clamp-2 text-destructive"
                      : "line-clamp-2"
                  }
                >
                  {reason}
                </div>
              ) : null}
            </div>
            {entry.hasPayloadData ? (
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={() => setDataOpen(true)}
                aria-label={viewDataLabel}
              >
                <Braces className="size-3.5" />
              </Button>
            ) : null}
          </>
        }
      >
        <div>{dateTimeLabel}</div>
        <div className="inline-flex flex-wrap items-baseline gap-x-1">
          {preview ? (
            <span className="break-words">
              {preview.length > 160
                ? `${preview.substring(0, 160)}...`
                : preview}
            </span>
          ) : null}
          {viewMoreButton}
        </div>
      </MobileRowCard>
    </>
  );
};

const CommunicationEntrySkeleton: React.FC<{ length?: number }> = ({
  length = 3,
}) => {
  return Array.from({ length }).map((_, index) => (
    <MobileRowCard
      key={index}
      title={
        <span className="flex items-center gap-2">
          <Skeleton className="size-4 rounded" />
          <Skeleton className="h-4 w-40" />
        </span>
      }
      status={<Skeleton className="h-5 w-14 rounded-full" />}
      footer={
        <>
          <Skeleton className="h-4 w-48" />
          <Skeleton className="size-8 rounded-md" />
        </>
      }
    >
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-8 w-full" />
    </MobileRowCard>
  ));
};

export type CustomerOrAppointment =
  | {
      customerId: string;
    }
  | {
      appointmentId: string;
    };

export const SendCommunicationButton: React.FC<CustomerOrAppointment> = (
  props,
) => {
  const t = useI18n("admin");
  const router = useRouter();
  const { user } = useAuth();

  if (!hasPermission(user, "communication", "send")) return null;

  return (
    <SendCommunicationDialog
      {...props}
      onSuccess={() => router.replace(`?key=${new Date().getTime()}`)}
    >
      <Button
        variant="primary"
        size="sm"
        aria-label={t("communications.sendNew")}
      >
        <Send />
        <TableToolbarActionLabel>
          {t("communications.sendNew")}
        </TableToolbarActionLabel>
      </Button>
    </SendCommunicationDialog>
  );
};

const toLoad = 10;

export type RecentCommunicationsProps = {
  direction?: CommunicationDirection[];
  channel?: CommunicationChannel[];
  status?: CommunicationLogStatus[];
  start?: Date | null;
  end?: Date | null;
  search?: string | null;
  member?: string[] | null;
} & CustomerOrAppointment;

export const RecentCommunications: React.FC<RecentCommunicationsProps> = ({
  direction,
  channel,
  status,
  start,
  end,
  search,
  member,
  ...rest
}) => {
  const t = useI18n("admin");
  const [logs, setLogs] = React.useState<CommunicationLog[]>([]);
  const [page, setPage] = React.useState(1);
  const [loading, setLoading] = React.useState(false);
  const [hasMore, setHasMore] = React.useState(true);
  const [initialLoad, setInitialLoad] = React.useState(true);
  const { ref, inView } = useInView({
    threshold: 0.5,
  });

  const customerId = "customerId" in rest ? rest.customerId : undefined;
  const appointmentId =
    "appointmentId" in rest ? rest.appointmentId : undefined;

  const loadLogs = React.useCallback(
    async (page: number) => {
      const result = await communicationLogsApi.getCommunicationLogs({
        participantType: ["customer"],
        page,
        limit: toLoad,
        customer: customerId ? [customerId] : undefined,
        appointmentId,
        direction,
        channel,
        status,
        start,
        end,
        search,
        member: member ?? undefined,
      });

      return {
        items: result.items,
        hasMore: page * toLoad < result.total,
      };
    },
    [
      customerId,
      appointmentId,
      direction,
      channel,
      status,
      start,
      end,
      search,
      member,
    ],
  );

  React.useEffect(() => {
    setPage(1);
    setHasMore(true);
    setInitialLoad(false);
    setLogs([]);
  }, [customerId, channel, direction, status, start, end, search, member]);

  React.useEffect(() => {
    const loadItems = async () => {
      if (!hasMore && !initialLoad) return;

      setLoading(true);
      try {
        const result = await loadLogs(page);

        if (page === 1) {
          setLogs(result.items);
        } else {
          setLogs((prev) => [...prev, ...result.items]);
        }

        setHasMore(result.hasMore);
        setInitialLoad(false);
      } catch (error) {
        console.error("Failed to fetch items:", error);
        toast.error(t("communications.requestError"));
      } finally {
        setLoading(false);
      }
    };

    loadItems();
  }, [page, loadLogs, initialLoad, hasMore]);

  React.useEffect(() => {
    if (inView && !loading && hasMore) {
      setPage((prev) => prev + 1);
    }
  }, [inView, loading, hasMore]);

  if (!loading && !hasMore && logs.length === 0) {
    const emptyTitle = customerId
      ? t("customers.noCommunications")
      : appointmentId
        ? t("appointments.view.noCommunications")
        : t("communications.empty");

    const emptyDescription = customerId
      ? t("customers.noCommunicationsDescription")
      : appointmentId
        ? t("appointments.view.noCommunicationsDescription")
        : t("communications.emptyDescription");

    return <TabEmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="grid grid-cols-1 gap-2 py-2">
      {loading && page === 1 && <CommunicationEntrySkeleton />}
      {logs?.map((log) => <CommunicationEntry entry={log} key={log._id} />)}
      {hasMore && !loading && <div ref={ref} className="h-1" />}
      {loading && page > 1 && <CommunicationEntrySkeleton />}
    </div>
  );
};
