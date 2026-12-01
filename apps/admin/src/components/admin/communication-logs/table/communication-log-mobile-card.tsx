"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import {
  CommunicationChannel,
  CommunicationLog,
  CommunicationLogStatus,
} from "@hacado/types/communication";
import { CommunicationLogPayloadDialog } from "@hacado/ui-admin-kit/communications";
import { CustomerName } from "@hacado/ui-admin/data-table";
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
import type { ReactNode } from "react";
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

export function CommunicationLogMobileCardLayout({
  select,
  dateTime,
  status,
  title,
  preview,
  meta,
  actions,
}: {
  select?: ReactNode;
  dateTime: ReactNode;
  status: ReactNode;
  title: ReactNode;
  preview: ReactNode;
  meta: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2">
          {select}
          <div className="min-w-0 break-words text-sm text-muted-foreground">
            {dateTime}
          </div>
        </div>
        {status}
      </div>

      <div className="min-w-0">
        {title}
        {preview}
      </div>

      <div className="flex items-center justify-between gap-2 border-t pt-3">
        <div className="min-w-0 flex-1 text-sm text-muted-foreground">
          {meta}
        </div>
        {actions ? (
          <div className="flex shrink-0 items-center gap-1.5">{actions}</div>
        ) : null}
      </div>
    </div>
  );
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

  let dateTime = DateTime.fromJSDate(new Date(log.dateTime)).setZone(timeZone);

  if (!dateTime.isValid) {
    dateTime = DateTime.invalid("invalid");
  }

  const dateLabel = dateTime.isValid
    ? dateTime.toLocaleString(DateTime.DATE_MED, { locale })
    : "-";

  const timeLabel = dateTime.isValid
    ? dateTime.toLocaleString(DateTime.TIME_SIMPLE, { locale })
    : "";

  const done = log.retriesDone ?? 0;
  const left = log.retriesLeft ?? 0;
  const statusLabel =
    log.status === "failed"
      ? left > 0
        ? t("communications.status.failedWithRetries", {
            done,
            max: done + left,
          })
        : t("communications.status.failedFinal")
      : t(`communications.status.${log.status}`);

  const channelLabel = t(`common.labels.channel.${log.channel}`);
  const participantTypeLabel = t(
    `common.labels.participantType.${log.participantType}`,
  );

  const destination = log.participant?.trim() || "—";

  const subject =
    log.subject?.trim() ||
    (log.customer ? null : destination) ||
    participantTypeLabel;

  const title = (
    <div className="flex items-center gap-2">
      <ChannelIcon channel={log.channel} />
      <div className="truncate text-base font-semibold">{subject || "—"}</div>
    </div>
  );

  const preview = log.preview ?? "";
  const previewNode = (
    <div className="mt-1 inline-flex flex-wrap items-baseline gap-x-1 text-sm text-muted-foreground">
      {preview ? (
        <span className="break-words">
          {preview.length > 160 ? `${preview.substring(0, 160)}...` : preview}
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
  );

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

  const dateTimeLabel =
    dateTime.isValid && timeLabel
      ? t.rich("communicationLogs.table.mobile.dateTime", {
          date: dateLabel,
          time: timeLabel,
          strong: (chunks: ReactNode) => (
            <span className="font-semibold text-foreground">{chunks}</span>
          ),
        })
      : dateLabel;

  return (
    <div className="overflow-hidden rounded-xl border bg-background">
      <CommunicationLogMobileCardLayout
        select={
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            aria-label={t("communicationLogs.table.actions.selectRow")}
            className="mt-0.5"
          />
        }
        dateTime={dateTimeLabel}
        status={
          <Badge
            variant={log.status === "failed" ? "destructive" : "outline"}
            size="sm"
          >
            {statusLabel}
          </Badge>
        }
        title={title}
        preview={previewNode}
        meta={
          <div className="flex min-w-0 flex-col gap-0.5">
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
        }
        actions={<CellAction log={log} />}
      />
    </div>
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function CommunicationLogMobileCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border bg-background">
      <CommunicationLogMobileCardLayout
        select={<div className="mt-0.5 size-4 rounded border" />}
        dateTime={
          <>
            <span>Mon, Jan 1</span>{" "}
            <span className="font-semibold text-foreground">10:00 AM</span>
          </>
        }
        status={
          <Badge size="sm" variant="outline">
            Sent
          </Badge>
        }
        title={
          <div className="flex items-center gap-2">
            <div className="size-4 rounded bg-muted" />
            <div className="truncate text-base font-semibold">Subject line</div>
          </div>
        }
        preview={
          <div className="mt-1 text-sm text-muted-foreground">
            Message preview text that spans a couple of lines for the skeleton.
          </div>
        }
        meta={
          <div className="flex min-w-0 flex-col gap-0.5">
            <div>Jane Doe</div>
            <div>Haircut</div>
            <div>Customer · Email</div>
            <div>dest@example.com</div>
            <div>Handler</div>
          </div>
        }
        actions={<div className="size-8 rounded-md border" />}
      />
    </div>
  );
}
