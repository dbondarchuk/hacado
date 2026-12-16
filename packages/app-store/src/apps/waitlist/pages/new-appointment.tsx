"use client";

import { Skeleton } from "@hacado/ui/skeleton";
import { useRouter, useSearchParams } from "next/navigation";
import { createSerializer, parseAsJson } from "nuqs/server";
import { useEffect } from "react";
import { getWaitlistEntry } from "../views/components/actions";
import { waitlistPreferredSuggestions } from "../waitlist-offer-prefill";

export const serialize = createSerializer({
  fromValue: parseAsJson((value) => value),
  data: parseAsJson((value) => value),
});

function parseSlotParam(raw: string | null): Date | undefined {
  if (!raw) {
    return undefined;
  }

  const asNumber = Number(raw);
  if (Number.isFinite(asNumber) && asNumber > 0) {
    const fromUnix =
      asNumber < 1e12 ? new Date(asNumber * 1000) : new Date(asNumber);

    if (!Number.isNaN(fromUnix.getTime())) {
      return fromUnix;
    }
  }

  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed;
  }

  return undefined;
}

export const WaitlistNewAppointmentPage: React.FC<{ appId: string }> = ({
  appId,
}) => {
  const searchParams = useSearchParams();
  const id = searchParams?.get("id");
  const slotParam = searchParams?.get("slot") ?? null;
  const suggestedParam = searchParams?.get("suggested") ?? null;
  const router = useRouter();

  useEffect(() => {
    if (!id) {
      router.replace("/dashboard/waitlist");
      return;
    }

    const slot = parseSlotParam(slotParam);

    const fn = async () => {
      const entry = await getWaitlistEntry(appId, id);
      if (!entry) {
        router.replace("/dashboard/waitlist");
        return;
      }

      const preferredSuggestions = waitlistPreferredSuggestions(
        entry,
        suggestedParam,
      );

      const offeredDuration = entry.duration ?? entry.service.duration;

      const value = {
        optionId: entry.service._id,
        addonsIds: entry.addons?.map((addon) => addon._id),
        customerId: entry.customer._id,
        memberId: entry.memberId,
        fields: {
          name: entry.name,
          email: entry.email,
          phone: entry.phone,
        },
        totalDuration: offeredDuration,
        ...(preferredSuggestions ? { preferredSuggestions } : {}),
        ...(slot ? { dateTime: slot.toISOString() } : {}),
      };

      const serialized = serialize({
        fromValue: value,
        data: { waitlistId: id },
      });

      router.replace(`/dashboard/appointments/new${serialized}`);
    };

    fn();
  }, [id, slotParam, suggestedParam, appId, router]);

  return <Skeleton className="w-full h-[70vh]" />;
};
