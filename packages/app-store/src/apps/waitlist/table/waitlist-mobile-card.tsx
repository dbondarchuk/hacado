"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import { CustomerName } from "@hacado/ui-admin/data-table";
import { Avatar, AvatarFallback, AvatarImage } from "@hacado/ui/avatar";
import { Badge, BadgeProps } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { Checkbox } from "@hacado/ui/checkbox";
import { useTimeZone } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { durationToTime } from "@hacado/utils/time";
import { Row } from "@tanstack/react-table";
import { CalendarPlus } from "lucide-react";
import { DateTime } from "luxon";
import { useState, type ReactNode } from "react";
import { WaitlistEntry, WaitlistStatus } from "../models";
import {
  WaitlistAdminKeys,
  WaitlistAdminNamespace,
  waitlistAdminNamespace,
} from "../translations/types";
import { WaitlistDate } from "../views/components/waitlist-date";
import { CellAction } from "./cell-action";

type WaitlistRow = WaitlistEntry & { appId: string };

function memberInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0]?.toUpperCase())
    .filter(Boolean)
    .slice(0, 2)
    .join("");
}

function shortMemberName(entry: WaitlistEntry) {
  const name = entry.member?.name?.trim();
  if (!name) return entry.member?.email ?? "-";

  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0];

  return `${parts[0]} ${parts[parts.length - 1]?.[0] ?? ""}.`;
}

function resolveStatus(
  entry: WaitlistEntry,
  timeZone: string,
): WaitlistStatus | "expired" {
  if (entry.status !== "active" || !entry.dates?.length) {
    return entry.status;
  }

  const now = DateTime.now().setZone(timeZone).startOf("day");
  const expired = entry.dates.every(
    (date) => DateTime.fromISO(date.date).setZone(timeZone) < now,
  );

  return expired ? "expired" : entry.status;
}

function StatusBadge({ status }: { status: WaitlistStatus | "expired" }) {
  const t = useI18n<WaitlistAdminNamespace, WaitlistAdminKeys>(
    waitlistAdminNamespace,
  );

  let variant: BadgeProps["variant"] = "secondary";
  if (status === "active") variant = "success";
  if (status === "dismissed" || status === "expired") variant = "warning";

  return (
    <Badge variant={variant} size="sm">
      {t(`statuses.${status}`)}
    </Badge>
  );
}

function NotePreview({ note }: { note: string }) {
  const t = useI18n<WaitlistAdminNamespace, WaitlistAdminKeys>(
    waitlistAdminNamespace,
  );

  const [showFull, setShowFull] = useState(false);
  const truncated = note.length > 80;

  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {t("table.columns.note")}
      </p>
      <p className="whitespace-pre-wrap text-sm text-foreground">
        {showFull || !truncated ? note : `${note.substring(0, 80)}...`}
      </p>
      {truncated ? (
        <Button
          variant="link-dashed"
          size="xs"
          className="self-start"
          onClick={() => setShowFull((value) => !value)}
        >
          {showFull ? t("view.note.showLess") : t("view.note.showMore")}
        </Button>
      ) : null}
    </div>
  );
}

export function WaitlistMobileCardLayout({
  leading,
  dateTime,
  status,
  title,
  subtitle,
  availability,
  note,
  addons,
  meta,
  actions,
}: {
  leading?: ReactNode;
  dateTime: ReactNode;
  status: ReactNode;
  title: ReactNode;
  subtitle: ReactNode;
  availability: ReactNode;
  note?: ReactNode;
  addons?: ReactNode;
  meta: ReactNode;
  actions: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2">
          {leading}
          <div className="min-w-0 text-sm text-muted-foreground">
            {dateTime}
          </div>
        </div>
        {status}
      </div>

      <div className="min-w-0">
        <div className="truncate text-base font-semibold">{title}</div>
        <div className="mt-0.5 truncate text-sm text-muted-foreground">
          {subtitle}
        </div>
      </div>

      <div className="flex flex-col gap-2">{availability}</div>

      {note ? <div className="border-t pt-3">{note}</div> : null}

      {addons ? <div className="flex flex-wrap gap-1.5">{addons}</div> : null}

      <div className="flex items-center justify-between gap-2 border-t pt-3">
        <div className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
          {meta}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">{actions}</div>
      </div>
    </div>
  );
}

export function WaitlistMobileCard({
  data: entry,
  row,
}: {
  data: WaitlistRow;
  row: Row<WaitlistRow>;
}) {
  const t = useI18n<WaitlistAdminNamespace, WaitlistAdminKeys>(
    waitlistAdminNamespace,
  );

  const tUi = useI18n("ui");
  const tAdmin = useI18n("admin");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const status = resolveStatus(entry, timeZone);

  let createdAt = DateTime.fromJSDate(new Date(entry.createdAt)).setZone(
    timeZone,
  );

  if (!createdAt.isValid) {
    createdAt = DateTime.invalid("invalid");
  }

  const dateLabel = createdAt.isValid
    ? createdAt.toLocaleString(DateTime.DATE_MED, { locale })
    : "-";

  const timeLabel = createdAt.isValid
    ? createdAt.toLocaleString(DateTime.TIME_SIMPLE, { locale })
    : "";

  const memberDisplayName = entry.member?.name || entry.member?.email || "-";
  const durationLabel = entry.duration
    ? tAdmin("common.timeDuration", durationToTime(entry.duration))
    : null;

  return (
    <div className="rounded-xl border bg-background">
      <WaitlistMobileCardLayout
        leading={
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            aria-label={tUi("common.selectRow")}
            className="mt-0.5"
          />
        }
        dateTime={
          <>
            <span>{dateLabel}</span>
            {timeLabel ? (
              <>
                <span className="mx-1.5">·</span>
                <span className="font-semibold text-foreground">
                  {timeLabel}
                </span>
              </>
            ) : null}
          </>
        }
        status={<StatusBadge status={status} />}
        title={
          entry.customerId ? (
            <Link
              href={`/dashboard/customers/${entry.customerId}`}
              variant="underline"
              className="text-foreground"
            >
              <CustomerName customer={entry.customer ?? { name: entry.name }} />
            </Link>
          ) : (
            <CustomerName customer={entry.customer ?? { name: entry.name }} />
          )
        }
        subtitle={
          <>
            {entry.service?.name ?? "-"}
            {durationLabel ? (
              <>
                <span className="mx-1.5">·</span>
                {durationLabel}
              </>
            ) : null}
          </>
        }
        availability={
          <>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {t("table.columns.dateAndTime")}
            </p>
            <WaitlistDate entry={entry} />
          </>
        }
        note={entry.note ? <NotePreview note={entry.note} /> : null}
        addons={
          entry.addons?.length
            ? entry.addons.map((addon) => (
                <Badge key={addon._id} variant="secondary" size="xs">
                  {addon.name}
                </Badge>
              ))
            : null
        }
        meta={
          <>
            <Avatar className="size-5 shrink-0">
              <AvatarImage
                src={entry.member?.image ?? undefined}
                alt={memberDisplayName}
              />
              <AvatarFallback className="text-[10px]">
                {memberInitials(memberDisplayName)}
              </AvatarFallback>
            </Avatar>
            <span className="truncate">{shortMemberName(entry)}</span>
          </>
        }
        actions={
          <>
            <Link
              href={`/dashboard/waitlist/appointment/new?id=${entry._id}`}
              button
              size="sm"
              variant="primary"
              className="h-8 px-2.5"
            >
              <CalendarPlus className="size-3.5" />
              <span className="sr-only">
                {t("table.actions.createAppointment")}
              </span>
            </Link>
            <CellAction waitlistEntry={entry} appId={entry.appId} />
          </>
        }
      />
    </div>
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function WaitlistMobileCardSkeleton() {
  return (
    <div className="rounded-xl border bg-background">
      <WaitlistMobileCardLayout
        leading={<div className="mt-0.5 size-4 rounded-sm border" />}
        dateTime={
          <>
            <span>Mon, Jan 1</span>
            <span className="mx-1.5">·</span>
            <span className="font-semibold text-foreground">10:00 AM</span>
          </>
        }
        status={
          <Badge variant="success" size="sm">
            Active
          </Badge>
        }
        title="Customer name"
        subtitle="Service name · 1 hr"
        availability={
          <>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Date and time
            </p>
            <div className="flex flex-col gap-2">
              <div className="space-y-1">
                <p className="text-xs font-medium">Jan 15, 2026</p>
                <div className="flex flex-wrap gap-1">
                  <Badge variant="outline" className="text-xs">
                    Morning
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    Afternoon
                  </Badge>
                </div>
              </div>
            </div>
          </>
        }
        note={
          <div className="flex flex-col gap-1.5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Note
            </p>
            <p className="text-sm">Customer note placeholder text here</p>
          </div>
        }
        addons={
          <Badge variant="secondary" size="xs">
            Addon name
          </Badge>
        }
        meta={
          <>
            <div className="size-5 shrink-0 rounded-full bg-muted" />
            <span className="truncate">Member N.</span>
          </>
        }
        actions={
          <>
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <CalendarPlus className="size-3.5" />
            </div>
            <div className="size-8 rounded-md border" />
          </>
        }
      />
    </div>
  );
}
