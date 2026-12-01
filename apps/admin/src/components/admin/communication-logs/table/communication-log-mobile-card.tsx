"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import {
  CommunicationChannel,
  CommunicationLog,
  CommunicationLogStatus,
} from "@hacado/types/communication";
import { CommunicationLogPayloadDialog } from "@hacado/ui-admin-kit/communications";
import { CustomerName, MobileRowCard } from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { Checkbox } from "@hacado/ui/checkbox";
import { useTimeZone } from "@hacado/ui/context";
import { useIsMobile } from "@hacado/ui/hooks";
import { Link } from "@hacado/ui/link";
import {
  TooltipResponsive,
  TooltipResponsiveContent,
  TooltipResponsiveTrigger,
} from "@hacado/ui/tooltip-responsive";
import { Row } from "@tanstack/react-table";
import { Mail, MailQuestion, MessageSquare } from "lucide-react";
import { DateTime } from "luxon";
import { CellAction } from "./cell-action";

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

export function CommunicationLogMobileCard({
  data: log,
  row,
}: {
  data: CommunicationLog;
  row: Row<CommunicationLog>;
}) {
  const t = useI18n("admin");
  const tAll = useI18n();
  const locale = useLocale();
  const timeZone = useTimeZone();
  const isMobile = useIsMobile();

  const dateTime = DateTime.fromJSDate(new Date(log.dateTime)).setZone(
    timeZone,
  );

  const done = log.retriesDone ?? 0;
  const left = log.retriesLeft ?? 0;
  const destination = log.participant?.trim() || "—";
  const handlerLabel = tAll(
    typeof log.handledBy === "string"
      ? log.handledBy
      : typeof log.handledBy === "object" && log.handledBy.key
        ? log.handledBy.key
        : "admin.common.labels.unknown",
    typeof log.handledBy === "object" && log.handledBy.args
      ? log.handledBy.args
      : undefined,
  );

  const reason = !log.reason
    ? null
    : typeof log.reason === "string"
      ? tAll.has(log.reason as never)
        ? tAll(log.reason as never)
        : log.reason
      : tAll(log.reason.key, log.reason.args);

  return (
    <MobileRowCard
      select={
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={t("communicationLogs.table.actions.selectRow")}
        />
      }
      title={
        <span className="flex min-w-0 items-center gap-2">
          <ChannelIcon channel={log.channel} />
          <span className="truncate">
            {log.subject?.trim() ||
              (log.customer ? null : destination) ||
              t(`common.labels.participantType.${log.participantType}`) ||
              "—"}
          </span>
        </span>
      }
      status={
        <Badge
          variant={log.status === "failed" ? "destructive" : "outline"}
          size="sm"
        >
          {log.status === "failed"
            ? left > 0
              ? t("communications.status.failedWithRetries", {
                  done,
                  max: done + left,
                })
              : t("communications.status.failedFinal")
            : t(`communications.status.${log.status}`)}
        </Badge>
      }
      footer={
        <>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm text-muted-foreground">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="shrink-0">
                {t(`common.labels.participantType.${log.participantType}`)}
              </span>
              <span className="shrink-0 text-muted-foreground/50">·</span>
              <span className="shrink-0">
                {t(`common.labels.channel.${log.channel}`)}
              </span>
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
                  {handlerLabel}
                </span>
              </TooltipResponsiveTrigger>
              <TooltipResponsiveContent side={isMobile ? "bottom" : "top"}>
                {handlerLabel}
              </TooltipResponsiveContent>
            </TooltipResponsive>
            {statusesWithReason.has(log.status) && reason ? (
              <div
                className={
                  log.status === "failed"
                    ? "line-clamp-2 text-destructive"
                    : "line-clamp-2"
                }
              >
                {reason}
              </div>
            ) : null}
          </div>
          <CellAction log={log} />
        </>
      }
    >
      <div>
        {dateTime.isValid
          ? dateTime.toLocaleString(DateTime.DATETIME_MED, { locale })
          : "-"}
      </div>
      {log.customer ? (
        <Link
          href={`/dashboard/customers/${log.customer._id}`}
          variant="underline"
          className="truncate"
        >
          <CustomerName customer={log.customer} />
        </Link>
      ) : null}
      {log.appointmentId && log.appointment?.service.name ? (
        <Link
          href={`/dashboard/appointments/${log.appointmentId}`}
          variant="underline"
          className="truncate"
        >
          {log.appointment.service.name}
        </Link>
      ) : null}
      <div className="inline-flex flex-wrap items-baseline gap-x-1">
        {log.preview ? (
          <span className="break-words">
            {log.preview.length > 160
              ? `${log.preview.substring(0, 160)}...`
              : log.preview}
          </span>
        ) : null}
        <CommunicationLogPayloadDialog
          logId={log._id}
          channel={log.channel}
          mode="body"
          title={t("communicationLogs.table.actions.logContent")}
          trigger={
            <Button
              variant="link-dashed"
              size="sm"
              className="h-auto px-0 py-0 text-sm text-muted-foreground hover:text-foreground"
            >
              {t("communicationLogs.table.actions.viewMore")}
            </Button>
          }
        />
      </div>
    </MobileRowCard>
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function CommunicationLogMobileCardSkeleton() {
  return (
    <MobileRowCard
      select={<div className="size-4 rounded border" />}
      title={
        <span className="flex items-center gap-2">
          <div className="size-4 rounded bg-muted" />
          <span className="truncate">Subject line</span>
        </span>
      }
      status={
        <Badge size="sm" variant="outline">
          Sent
        </Badge>
      }
      footer={
        <>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm text-muted-foreground">
            <div>Customer · Email</div>
            <div>dest@example.com</div>
            <div>Handler</div>
          </div>
          <div className="size-8 rounded-md border" />
        </>
      }
    >
      <div>Mon, Jan 1, 10:00 AM</div>
      <div>Jane Doe</div>
      <div>
        Message preview text that spans a couple of lines for the skeleton.
      </div>
    </MobileRowCard>
  );
}
