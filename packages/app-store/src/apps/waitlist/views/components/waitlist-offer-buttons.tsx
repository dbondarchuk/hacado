"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import { cn } from "@hacado/ui/cn";
import { useTimeZone } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { Skeleton } from "@hacado/ui/skeleton";
import { SMS_DATETIME } from "@hacado/utils/sms-date";
import { DEFAULT_SUGGESTED_SLOT_COUNT } from "@hacado/utils/suggested-slots";
import { DateTime } from "luxon";
import {
  WaitlistAdminKeys,
  waitlistAdminNamespace,
  WaitlistAdminNamespace,
} from "../../translations/types";
import { waitlistOfferAppointmentHref } from "../../waitlist-offer-prefill";

const OFFER_SKELETON_WIDTHS = ["w-36", "w-40", "w-32"] as const;

export function WaitlistOfferButtonsSkeleton({
  count = DEFAULT_SUGGESTED_SLOT_COUNT,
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
            href={waitlistOfferAppointmentHref(entryId, slot, slots)}
            button
            variant="default"
            size="sm"
            className={cn("rounded-full px-4", className)}
          >
            {t("tab.offer", {
              slot: DateTime.fromJSDate(date, { zone: timeZone })
                .setLocale(locale)
                .toLocaleString(SMS_DATETIME),
            })}
          </Link>
        );
      })}
    </>
  );
}
