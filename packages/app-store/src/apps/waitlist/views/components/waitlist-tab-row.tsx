"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import { SendCommunicationDialog } from "@hacado/ui-admin-kit/communications";
import { Avatar, AvatarFallback, AvatarImage } from "@hacado/ui/avatar";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { useTimeZone } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import {
  ResponsiveDialog as Dialog,
  ResponsiveDialogClose as DialogClose,
  ResponsiveDialogContent as DialogContent,
  ResponsiveDialogFooter as DialogFooter,
  ResponsiveDialogHeader as DialogHeader,
  ResponsiveDialogTitle as DialogTitle,
  ResponsiveDialogTrigger as DialogTrigger,
} from "@hacado/ui/responsive-dialog";
import { ScrollArea } from "@hacado/ui/scroll-area";
import { toastPromise } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import { durationToTime } from "@hacado/utils/time";
import { CalendarPlus, Send, X } from "lucide-react";
import { DateTime } from "luxon";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { WaitlistEntry } from "../../models";
import {
  WaitlistAdminKeys,
  waitlistAdminNamespace,
  WaitlistAdminNamespace,
} from "../../translations/types";
import { dismissWaitlistEntry } from "./actions";
import { WaitlistOfferButtonsSkeleton } from "./waitlist-offer-buttons";

export type WaitlistTabRowProps = {
  entry: WaitlistEntry;
  appId: string;
  offerActions?: React.ReactNode;
  showOfferSkeleton?: boolean;
  className?: string;
};

export const WaitlistTabRow: React.FC<WaitlistTabRowProps> = ({
  entry,
  appId,
  offerActions,
  showOfferSkeleton = false,
  className,
}) => {
  const t = useI18n<WaitlistAdminNamespace, WaitlistAdminKeys>(
    waitlistAdminNamespace,
  );

  const tAdmin = useI18n("admin");
  const router = useRouter();
  const locale = useLocale();
  const timeZone = useTimeZone();
  const customerName = entry.customer?.name ?? entry.name;
  const serviceName = entry.service?.name ?? t("view.unknown");
  const initials = customerName
    .split(" ")
    .map((part) => part[0]?.toUpperCase())
    .filter(Boolean)
    .slice(0, 2)
    .join("");

  const [loading, setLoading] = useState(false);
  const [showFullNote, setShowFullNote] = useState(false);

  const onDismiss = async () => {
    setLoading(true);
    try {
      await toastPromise(dismissWaitlistEntry(appId, entry._id), {
        success: t("view.toast.dismissed"),
        error: tAdmin("common.toasts.error"),
      });

      router.refresh();
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const createHref = `/dashboard/waitlist/appointment/new?id=${entry._id}`;

  const sortedDates = entry.asSoonAsPossible
    ? []
    : [...(entry.dates ?? [])].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className={cn("flex flex-col gap-4 px-5 py-5", className)}>
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar className="size-10 shrink-0">
            <AvatarImage
              src={entry.customer?.avatar ?? undefined}
              alt={customerName}
            />
            <AvatarFallback className="bg-primary/10 font-display text-primary">
              {initials || "?"}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate font-medium text-foreground">
              <Link
                href={`/dashboard/customers/${entry.customerId}`}
                variant="underline"
              >
                {customerName}
              </Link>
            </p>
            <p className="truncate text-sm text-muted-foreground">
              {serviceName}
            </p>
            <p className="text-xs text-muted-foreground">
              {t("view.submitted", {
                date: DateTime.fromJSDate(entry.createdAt, {
                  zone: timeZone,
                })
                  .setLocale(locale)
                  .toLocaleString(DateTime.DATETIME_MED),
              })}
            </p>
          </div>
        </div>
        <span className="shrink-0 text-xs font-medium px-2.5 py-1 rounded-full bg-amber-50 text-amber-600">
          {t("view.badge")}
        </span>
      </div>

      <div>
        <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2.5">
          {t("view.preferredAvailability")}
          {entry.duration
            ? ` · ${tAdmin("common.timeDuration", durationToTime(entry.duration))}`
            : ""}
        </p>
        {entry.asSoonAsPossible ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium px-3 py-1.5 rounded-full bg-green-50 text-green-600 border border-green-100">
              {t("view.asSoonAsPossible")}
            </span>
            <p className="text-xs text-muted-foreground">
              {t("view.noSpecificDates")}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {sortedDates.slice(0, 3).map(({ date, time }) => (
              <div key={date} className="flex items-start gap-3">
                <div className="w-24 shrink-0 pt-1 text-xs font-medium text-muted-foreground">
                  {DateTime.fromISO(date, { zone: timeZone })
                    .setLocale(locale)
                    .toFormat("EEE, MMM d")}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {time.map((timeSlot) => (
                    <span
                      key={timeSlot}
                      className="text-xs px-2.5 py-1 rounded-full bg-muted text-muted-foreground border border-border"
                    >
                      {t(`view.times.short.${timeSlot}`)}
                    </span>
                  ))}
                </div>
              </div>
            ))}
            {sortedDates.length > 3 ? (
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="link-dashed" size="xs">
                    {t("view.viewAll")}
                  </Button>
                </DialogTrigger>
                <DialogContent
                  className="flex flex-col max-h-full"
                  overlayVariant="blur"
                >
                  <DialogHeader>
                    <DialogTitle>{t("view.dates")}</DialogTitle>
                  </DialogHeader>
                  <div className="grid">
                    <ScrollArea className="max-h-[60vh]">
                      <div className="flex flex-col gap-2">
                        {sortedDates.map((dateEntry) => (
                          <div
                            key={dateEntry.date}
                            className="flex items-start gap-3"
                          >
                            <div className="w-24 shrink-0 pt-1 text-xs font-medium text-muted-foreground">
                              {DateTime.fromISO(dateEntry.date, {
                                zone: timeZone,
                              })
                                .setLocale(locale)
                                .toFormat("EEE, MMM d")}
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {dateEntry.time.map((timeSlot) => (
                                <span
                                  key={timeSlot}
                                  className="text-xs px-2.5 py-1 rounded-full bg-muted text-muted-foreground border border-border"
                                >
                                  {t(`view.times.descriptions.${timeSlot}`)}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  </div>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="secondary">
                        {tAdmin("common.buttons.close")}
                      </Button>
                    </DialogClose>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            ) : null}
          </div>
        )}
      </div>

      {entry.addons && entry.addons.length > 0 ? (
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">
            {t("view.addons")}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {entry.addons.map((addon) => (
              <span
                key={addon._id}
                className="text-xs px-2.5 py-1 rounded-full bg-blue-50 text-blue-600 border border-blue-100"
              >
                {addon.name}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {entry.note ? (
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1.5">
            {t("view.note.title")}
          </p>
          <div className="flex flex-col gap-2 text-sm text-foreground leading-relaxed">
            <div className="whitespace-pre-wrap">
              {showFullNote
                ? entry.note
                : entry.note.substring(0, 80) +
                  (entry.note.length > 80 ? "..." : "")}
            </div>
            {entry.note.length > 80 ? (
              <Button
                variant="link-dashed"
                onClick={() => setShowFullNote(!showFullNote)}
                className="w-fit"
                size="xs"
              >
                {!showFullNote
                  ? t("view.note.showMore")
                  : t("view.note.showLess")}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {entry.member ? (
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar className="size-8 shrink-0">
            <AvatarImage
              src={entry.member.image ?? undefined}
              alt={entry.member.name || entry.member.email || t("view.member")}
            />
            <AvatarFallback>
              {(entry.member.name || entry.member.email || "?")
                .split(" ")
                .map((part) => part[0]?.toUpperCase())
                .filter(Boolean)
                .slice(0, 2)
                .join("")}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{t("view.member")}</p>
            <p className="truncate text-sm font-medium text-foreground">
              {entry.member.name || entry.member.email || "-"}
            </p>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {showOfferSkeleton ? <WaitlistOfferButtonsSkeleton /> : offerActions}
        <Link
          href={createHref}
          button
          variant="secondary"
          size="sm"
          className="rounded-full px-4"
        >
          <CalendarPlus className="size-4" />
          {t("view.createAppointment")}
        </Link>
        <div className="flex-1" />
        {/* <div className="flex flex-wrap gap-2"> */}
        <SendCommunicationDialog customerId={entry.customerId}>
          <Button variant="secondary" size="sm" className="rounded-full">
            <Send className="size-4" />
            {t("view.sendMessage")}
          </Button>
        </SendCommunicationDialog>
        <Button
          onClick={onDismiss}
          variant="destructive"
          size="sm"
          className="rounded-full"
          disabled={loading}
        >
          {loading ? <Spinner /> : <X className="size-4" />}
          {t("view.dismiss")}
        </Button>
        {/* </div> */}
      </div>
    </div>
  );
};
