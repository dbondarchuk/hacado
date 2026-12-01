"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import { AppointmentOption } from "@hacado/types/booking";
import { useAuth } from "@hacado/ui-admin/context";
import { Checkbox } from "@hacado/ui/checkbox";
import { useCurrencyFormat, useTimeZone } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { hasPermission } from "@hacado/utils/permissions";
import { durationToTime } from "@hacado/utils/time";
import { Row } from "@tanstack/react-table";
import { ChevronRight } from "lucide-react";
import { DateTime } from "luxon";
import { CatalogMobileCardLayout } from "../../catalog-mobile-card-layout";
import { CellAction } from "./cell-action";

export function ServiceMobileCard({
  data: service,
  row,
}: {
  data: AppointmentOption;
  row: Row<AppointmentOption>;
}) {
  const t = useI18n("admin");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const currencyFormat = useCurrencyFormat();
  const { user } = useAuth();
  const canSelect = hasPermission(user, "service", "delete");
  const canUpdate = hasPermission(user, "service", "update");

  const updatedAt = DateTime.fromJSDate(new Date(service.updatedAt)).setZone(
    timeZone,
  );

  const updatedLabel = updatedAt.isValid
    ? t("catalog.services.table.mobile.updatedAt", {
        date: updatedAt.toLocaleString(DateTime.DATETIME_MED, { locale }),
      })
    : null;

  let durationLabel: string | null = null;
  let priceLabel: string;

  if (service.durationType === "flexible") {
    durationLabel = t("catalog.services.table.mobile.durationRange", {
      min: t("common.timeDuration", durationToTime(service.durationMin)),
      max: t("common.timeDuration", durationToTime(service.durationMax)),
    });

    priceLabel =
      service.pricePerHour == null || service.pricePerHour === 0
        ? t("common.free")
        : t("common.pricePerHour", {
            price: currencyFormat(service.pricePerHour),
          });
  } else {
    durationLabel = t("common.timeDuration", durationToTime(service.duration));
    priceLabel = !service.price
      ? t("common.free")
      : currencyFormat(service.price);
  }

  return (
    <div className="relative overflow-hidden rounded-xl border bg-background">
      {canUpdate ? (
        <Link
          href={`/dashboard/catalog/services/${service._id}`}
          variant="none"
          className="absolute inset-0 z-0 rounded-xl text-foreground no-underline hover:bg-muted/30 hover:text-foreground"
          aria-label={service.name}
        />
      ) : null}
      <CatalogMobileCardLayout
        select={
          canSelect ? (
            <Checkbox
              checked={row.getIsSelected()}
              onCheckedChange={(value) => row.toggleSelected(!!value)}
              aria-label={t("common.selectRow")}
              className="relative z-10 pointer-events-auto"
              onClick={(event) => event.stopPropagation()}
            />
          ) : undefined
        }
        title={<span className="relative z-10">{service.name}</span>}
        status={
          <span className="relative z-10 text-base font-semibold tabular-nums">
            {priceLabel}
          </span>
        }
        details={
          durationLabel ? (
            <span className="relative z-10">{durationLabel}</span>
          ) : undefined
        }
        meta={
          updatedLabel ? (
            <span className="relative z-10">{updatedLabel}</span>
          ) : undefined
        }
        actions={
          <div className="relative z-10 flex items-center gap-1 pointer-events-auto">
            <CellAction option={service} />
            {canUpdate ? (
              <ChevronRight className="size-4 text-muted-foreground pointer-events-none" />
            ) : null}
          </div>
        }
      />
    </div>
  );
}
