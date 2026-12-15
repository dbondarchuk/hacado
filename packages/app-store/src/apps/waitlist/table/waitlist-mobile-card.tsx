"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import {
  CustomerName,
  MobileRowCard,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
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
import { useState } from "react";
import { WaitlistEntry, WaitlistStatus } from "../models";
import {
  WaitlistAdminKeys,
  WaitlistAdminNamespace,
  waitlistAdminNamespace,
} from "../translations/types";
import { WaitlistDate } from "../views/components/waitlist-date";
import { CellAction } from "./cell-action";
import { WaitlistRowOffers, WaitlistTableRow } from "./row-offers";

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
    <div className="mt-1 flex flex-col gap-1.5 border-t pt-2">
      <p className="text-xs font-medium uppercase tracking-wide">
        {t("table.columns.note")}
      </p>
      <p className="whitespace-pre-wrap text-foreground">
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

export function WaitlistMobileCard({
  data: entry,
  row,
}: {
  data: WaitlistTableRow;
  row: Row<WaitlistTableRow>;
}) {
  const t = useI18n<WaitlistAdminNamespace, WaitlistAdminKeys>(
    waitlistAdminNamespace,
  );

  const tUi = useI18n("ui");
  const tAdmin = useI18n("admin");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const status = resolveStatus(entry, timeZone);

  const createdAt = DateTime.fromJSDate(new Date(entry.createdAt)).setZone(
    timeZone,
  );

  const memberDisplayName = entry.member?.name || entry.member?.email || "-";
  const customerName = entry.customer ?? { name: entry.name };

  return (
    <MobileRowCard
      href={
        entry.customerId
          ? `/dashboard/customers/${entry.customerId}`
          : undefined
      }
      select={
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={tUi("common.selectRow")}
        />
      }
      title={<CustomerName customer={customerName} />}
      status={<StatusBadge status={status} />}
      footer={
        <>
          <div className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
            {createdAt.isValid
              ? createdAt.toLocaleString(DateTime.DATETIME_MED, { locale })
              : "-"}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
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
          </div>
        </>
      }
    >
      <MobileRowCardDetail label={t("table.columns.option")}>
        {entry.service?.name ?? "-"}
      </MobileRowCardDetail>
      {entry.duration ? (
        <MobileRowCardDetail label={t("view.duration")}>
          {tAdmin("common.timeDuration", durationToTime(entry.duration))}
        </MobileRowCardDetail>
      ) : null}
      <MobileRowCardDetail label={t("table.columns.member")}>
        <span className="inline-flex min-w-0 items-center gap-1.5">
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
        </span>
      </MobileRowCardDetail>
      <div className="mt-1 flex flex-col gap-2">
        <p className="text-xs font-medium uppercase tracking-wide">
          {t("table.columns.dateAndTime")}
        </p>
        <WaitlistDate entry={entry} />
        <WaitlistRowOffers entry={entry} buttonClassName="w-full" />
      </div>
      {entry.note ? <NotePreview note={entry.note} /> : null}
      {entry.addons?.length ? (
        <div className="mt-1 flex flex-wrap gap-1.5">
          {entry.addons.map((addon) => (
            <Badge key={addon._id} variant="secondary" size="xs">
              {addon.name}
            </Badge>
          ))}
        </div>
      ) : null}
    </MobileRowCard>
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function WaitlistMobileCardSkeleton() {
  return (
    <MobileRowCard
      select={<div className="size-4 rounded-sm border" />}
      title="Customer name"
      status={
        <Badge variant="success" size="sm">
          Active
        </Badge>
      }
      footer={
        <>
          <div className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
            Mon, Jan 1, 10:00 AM
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <CalendarPlus className="size-3.5" />
            </div>
            <div className="size-8 rounded-md border" />
          </div>
        </>
      }
    >
      <MobileRowCardDetail label="Service">Service name</MobileRowCardDetail>
      <MobileRowCardDetail label="Duration">1 hr, 0 min</MobileRowCardDetail>
      <MobileRowCardDetail label="Member">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <div className="size-5 shrink-0 rounded-full bg-muted" />
          <span className="truncate">Member N.</span>
        </span>
      </MobileRowCardDetail>
      <div className="mt-1 flex flex-col gap-2">
        <p className="text-xs font-medium uppercase tracking-wide">
          Date and time
        </p>
        <div className="flex flex-wrap gap-1">
          <Badge variant="outline" className="text-xs">
            Morning
          </Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="h-8 w-36 rounded-full bg-muted" />
          <div className="h-8 w-40 rounded-full bg-muted" />
          <div className="h-8 w-32 rounded-full bg-muted" />
        </div>
      </div>
    </MobileRowCard>
  );
}
