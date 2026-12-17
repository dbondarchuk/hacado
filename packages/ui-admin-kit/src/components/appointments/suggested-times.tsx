"use client";

import { appointmentsApi } from "@hacado/api-sdk/admin/appointments";
import { useI18n, useLocale } from "@hacado/i18n/client";
import { Button } from "@hacado/ui/button";
import { useTimeZone } from "@hacado/ui/context";
import { Skeleton } from "@hacado/ui/skeleton";
import { SMS_DATETIME } from "@hacado/utils/sms-date";
import { DEFAULT_SUGGESTED_SLOT_COUNT } from "@hacado/utils/suggested-slots";
import { DateTime } from "luxon";
import React from "react";

export function SuggestedAppointmentTimes({
  memberId,
  duration,
  appointmentId,
  preferredSuggestions,
  disabled,
  enabled = true,
  onSelect,
}: {
  memberId?: string;
  duration?: number;
  appointmentId?: string;
  preferredSuggestions?: {
    slots: string[];
    duration: number;
    memberId: string;
  };
  disabled?: boolean;
  enabled?: boolean;
  onSelect: (date: Date) => void;
}) {
  const t = useI18n("admin");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const [state, setState] = React.useState<{
    loading: boolean;
    error: boolean;
    slots: Date[];
    key: string;
  }>({ loading: false, error: false, slots: [], key: "" });

  const preferenceKey = JSON.stringify(
    Array.isArray(preferredSuggestions?.slots)
      ? preferredSuggestions.slots
          .filter((slot) => typeof slot === "string")
          .slice(0, DEFAULT_SUGGESTED_SLOT_COUNT)
      : [],
  );

  const preferred = React.useMemo(
    () => JSON.parse(preferenceKey) as string[],
    [preferenceKey],
  );

  const requestKey = JSON.stringify([
    memberId,
    duration,
    appointmentId,
    preferenceKey,
  ]);

  React.useEffect(() => {
    console.log("Requesting suggested times", enabled, memberId, duration);
    if (
      !enabled ||
      !memberId ||
      !duration ||
      !Number.isInteger(duration) ||
      duration < 1 ||
      duration > 14400
    ) {
      console.log("Not enabled", enabled, memberId, duration);
      setState({ loading: false, error: false, slots: [], key: requestKey });
      return;
    }

    const controller = new AbortController();
    setState({ loading: true, error: false, slots: [], key: requestKey });
    const timer = setTimeout(() => {
      void appointmentsApi
        .getSuggestedTimes({
          memberId,
          duration,
          appointmentId,
          preferred,
          signal: controller.signal,
        })
        .then((slots) => {
          if (!controller.signal.aborted) {
            setState({ loading: false, error: false, slots, key: requestKey });
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setState({
              loading: false,
              error: true,
              slots: [],
              key: requestKey,
            });
          }
        });
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [enabled, memberId, duration, appointmentId, preferred, requestKey]);

  if (
    !enabled ||
    !memberId ||
    !duration ||
    !Number.isInteger(duration) ||
    duration < 1 ||
    duration > 14400
  ) {
    return null;
  }

  const isCurrent = state.key === requestKey;
  const slots = isCurrent ? state.slots : [];
  const loading = isCurrent ? state.loading : true;

  return (
    <div className="space-y-2" aria-live="polite">
      <p className="text-sm text-muted-foreground">
        {t("appointments.suggestedTimes.label")}
      </p>
      {slots.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {slots.map((slot) => (
            <Button
              key={slot.toISOString()}
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full"
              disabled={disabled}
              onClick={() => onSelect(slot)}
            >
              {DateTime.fromJSDate(slot, { zone: timeZone })
                .setLocale(locale)
                .toLocaleString(SMS_DATETIME)}
            </Button>
          ))}
        </div>
      )}
      {loading ? (
        <div className="flex flex-wrap gap-2">
          {Array.from(
            { length: DEFAULT_SUGGESTED_SLOT_COUNT - slots.length },
            (_, i) => (
              <Skeleton key={i} className="h-8 w-36 rounded-full" />
            ),
          )}
        </div>
      ) : isCurrent && state.error ? (
        <p className="text-sm text-muted-foreground">
          {t("appointments.suggestedTimes.error")}
        </p>
      ) : slots.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("appointments.suggestedTimes.empty")}
        </p>
      ) : null}
    </div>
  );
}
