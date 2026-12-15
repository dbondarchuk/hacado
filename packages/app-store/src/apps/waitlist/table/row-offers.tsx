"use client";

import { cn } from "@hacado/ui/utils";
import { WaitlistEntry } from "../models";
import {
  WaitlistOfferButtons,
  WaitlistOfferButtonsSkeleton,
} from "../views/components/waitlist-offer-buttons";

export type WaitlistTableRow = WaitlistEntry & {
  suggestedSlots?: string[];
};

export function WaitlistRowOffers({
  entry,
  buttonClassName,
  className,
}: {
  entry: WaitlistTableRow;
  className?: string;
  buttonClassName?: string;
}) {
  if (entry.status !== "active" || entry.suggestedSlots?.length === 0) {
    return null;
  }

  return (
    <div className={cn("mt-2 flex flex-wrap gap-2", className)}>
      {entry.suggestedSlots === undefined ? (
        <WaitlistOfferButtonsSkeleton className={buttonClassName} />
      ) : (
        <WaitlistOfferButtons
          entryId={entry._id}
          slots={entry.suggestedSlots}
          className={buttonClassName}
        />
      )}
    </div>
  );
}
