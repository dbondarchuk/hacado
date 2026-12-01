"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import { AppointmentOption } from "@hacado/types/booking";
import { useAuth } from "@hacado/ui-admin/context";
import {
  MobileRowCard,
  MobileRowCardChevronLink,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { Checkbox } from "@hacado/ui/checkbox";
import { useCurrencyFormat, useTimeZone } from "@hacado/ui/context";
import { hasPermission } from "@hacado/utils/permissions";
import { durationToTime } from "@hacado/utils/time";
import { Row } from "@tanstack/react-table";
import { DateTime } from "luxon";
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

  return (
    <MobileRowCard
      href={
        canUpdate ? `/dashboard/catalog/services/${service._id}` : undefined
      }
      select={
        canSelect ? (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            aria-label={t("common.selectRow")}
          />
        ) : undefined
      }
      title={service.name}
      footer={
        <>
          <div className="min-w-0 flex-1 break-words text-sm text-muted-foreground">
            {updatedAt.isValid
              ? t("catalog.services.table.mobile.updatedAt", {
                  date: updatedAt.toLocaleString(DateTime.DATETIME_MED, {
                    locale,
                  }),
                })
              : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <CellAction option={service} />
            {canUpdate ? (
              <MobileRowCardChevronLink
                href={`/dashboard/catalog/services/${service._id}`}
                label={service.name}
              />
            ) : null}
          </div>
        </>
      }
    >
      <MobileRowCardDetail label={t("catalog.services.form.price")}>
        {service.durationType === "flexible"
          ? service.pricePerHour == null || service.pricePerHour === 0
            ? t("common.free")
            : t("common.pricePerHour", {
                price: currencyFormat(service.pricePerHour),
              })
          : !service.price
            ? t("common.free")
            : currencyFormat(service.price)}
      </MobileRowCardDetail>
      <MobileRowCardDetail label={t("catalog.services.form.duration")}>
        {service.durationType === "flexible"
          ? t("catalog.services.table.mobile.durationRange", {
              min: t(
                "common.timeDuration",
                durationToTime(service.durationMin),
              ),
              max: t(
                "common.timeDuration",
                durationToTime(service.durationMax),
              ),
            })
          : t("common.timeDuration", durationToTime(service.duration))}
      </MobileRowCardDetail>
    </MobileRowCard>
  );
}
