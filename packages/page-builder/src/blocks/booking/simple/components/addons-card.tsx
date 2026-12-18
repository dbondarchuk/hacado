import { useI18n } from "@hacado/i18n/client";
import {
  AppointmentAddon,
  effectiveAddonDuration,
  effectiveAddonPrice,
  isAddonAvailableForMember,
} from "@hacado/types/booking";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@hacado/ui/card";
import { Checkbox } from "@hacado/ui/checkbox";
import { useCurrencyFormat } from "@hacado/ui/context";
import { Markdown } from "@hacado/ui/markdown";
import { durationToTime } from "@hacado/utils/time";
import { DollarSign, Timer } from "lucide-react";
import React from "react";
import { useScheduleContext } from "./context";

export const AddonsCard: React.FC = () => {
  const i18n = useI18n("translation");
  const {
    appointmentOption,
    setSelectedAddons,
    selectedAddons,
    setDiscount,
    className,
    selectedMemberId,
    isAnySpecialist,
    activeStaff,
  } = useScheduleContext();

  const currencyFormat = useCurrencyFormat();

  const availableAddons = (appointmentOption.addons || []).filter((addon) => {
    if (isAnySpecialist && !selectedMemberId) {
      return activeStaff.some((staff) =>
        isAddonAvailableForMember(addon.staff, staff.member.id),
      );
    }

    return isAddonAvailableForMember(addon.staff, selectedMemberId);
  });

  const onClick = (option: AppointmentAddon): void => {
    const index = (selectedAddons || []).findIndex(
      (addon) => addon._id === option._id,
    );

    if (index < 0) {
      setSelectedAddons([...(selectedAddons || []), option]);
    } else {
      setSelectedAddons([
        ...(selectedAddons || []).slice(0, index),
        ...(selectedAddons || []).slice(index + 1),
      ]);
    }

    setDiscount(undefined);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="text-center">
        <h2 className="text-xl">{i18n("booking.addons.selectLabel")}</h2>
      </div>
      <div className={className}>
        {availableAddons.map((addon) => {
          const price = effectiveAddonPrice(
            addon.price,
            addon.staff,
            selectedMemberId,
          );

          const duration = effectiveAddonDuration(
            addon.duration,
            addon.staff,
            selectedMemberId,
          );

          return (
            <Card
              key={addon._id}
              onClick={() => onClick(addon)}
              className="cursor-pointer flex flex-col justify-between"
            >
              <CardHeader
                className="flex flex-row w-full"
                id={`addon-${addon._id}`}
              >
                <div className="flex flex-col grow gap-2">
                  <CardTitle className="mt-0">{addon.name}</CardTitle>
                  <CardDescription className="flex flex-col gap-2">
                    {duration ? (
                      <div
                        className="flex flex-row items-center"
                        aria-label={i18n(
                          "common.formats.formDurationHourMinutesLabel",
                          durationToTime(duration),
                        )}
                      >
                        <Timer className="mr-1" />
                        {i18n(
                          "common.formats.durationHourMin",
                          durationToTime(duration),
                        )}
                      </div>
                    ) : null}
                    {price ? (
                      <div
                        className="flex flex-row items-center"
                        aria-label={i18n("common.formats.formPriceLabel", {
                          price: currencyFormat(price),
                        })}
                      >
                        <DollarSign className="mr-1" />
                        {currencyFormat(price)}
                      </div>
                    ) : null}
                  </CardDescription>
                </div>
                <div className="flex place-content-start">
                  <Checkbox
                    aria-describedby={`addon-${addon._id}`}
                    checked={selectedAddons?.some((a) => a._id === addon._id)}
                  />
                </div>
              </CardHeader>
              {addon.description ? (
                <CardContent>
                  <Markdown markdown={addon.description} prose="simple" />
                </CardContent>
              ) : null}
            </Card>
          );
        })}
      </div>
    </div>
  );
};
