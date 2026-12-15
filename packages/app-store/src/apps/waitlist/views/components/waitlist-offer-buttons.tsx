"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import { cn } from "@hacado/ui/cn";
import { useTimeZone } from "@hacado/ui/context";
import { use12HourFormat } from "@hacado/ui/hooks";
import { Link } from "@hacado/ui/link";
import { Skeleton } from "@hacado/ui/skeleton";
import { DateTime } from "luxon";
import {
  WaitlistAdminKeys,
  waitlistAdminNamespace,
  WaitlistAdminNamespace,
} from "../../translations/types";

const OFFER_SKELETON_WIDTHS = ["w-36", "w-40", "w-32"] as const;

export function WaitlistOfferButtonsSkeleton({
  count = 3,
  className,
}: {
  count?: number;
  className?: string;
}) {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <Skeleton
          key={index}
          className={cn(
            "h-8 rounded-full",
            OFFER_SKELETON_WIDTHS[index % OFFER_SKELETON_WIDTHS.length],
            className,
          )}
        />
      ))}
    </>
  );
}

export function WaitlistOfferButtons({
  entryId,
  slots,
  className,
}: {
  entryId: string;
  slots: string[];
  className?: string;
}) {
  const t = useI18n<WaitlistAdminNamespace, WaitlistAdminKeys>(
    waitlistAdminNamespace,
  );

  const locale = useLocale();
  const timeZone = useTimeZone();
  const uses12HourFormat = use12HourFormat();
  const createHref = `/dashboard/waitlist/appointment/new?id=${entryId}`;
  const offerFormat = uses12HourFormat
    ? "EEE, MMM d · h:mm a"
    : "EEE, MMM d · HH:mm";

  if (slots.length === 0) {
    return null;
  }

  return (
    <>
      {slots.map((slot) => {
        const date = new Date(slot);

        return (
          <Link
            key={slot}
            href={`${createHref}&slot=${encodeURIComponent(slot)}`}
            button
            variant="default"
            size="sm"
            className={cn("rounded-full px-4", className)}
          >
            {t("tab.offer", {
              slot: DateTime.fromJSDate(date, { zone: timeZone })
                .setLocale(locale)
                .toFormat(offerFormat),
            })}
          </Link>
        );
      })}
    </>
  );
}
