import { servicesApi } from "@hacado/api-sdk/admin/services";
import { useI18n } from "@hacado/i18n/client";
import { AppointmentOption } from "@hacado/types/booking";
import { cn } from "@hacado/ui/cn";
import { IComboboxItem } from "@hacado/ui/combobox";
import { ComboboxAsync } from "@hacado/ui/combobox-async";
import { useCurrencyFormat } from "@hacado/ui/context";
import { Skeleton } from "@hacado/ui/skeleton";
import { durationToTime } from "@hacado/utils/time";
import { Clock, DollarSign } from "lucide-react";
import React from "react";

const ServiceLabel: React.FC<{ option: AppointmentOption }> = ({ option }) => {
  const t = useI18n("admin");
  const currencyFormat = useCurrencyFormat();
  const time =
    option.durationType === "fixed" ? durationToTime(option.duration) : null;

  return (
    <span className="flex flex-col justify-center gap-2 shrink overflow-hidden text-nowrap min-w-0">
      {option.name}{" "}
      {time && (
        <div className="inline-flex gap-2 items-center text-xs italic">
          <Clock size={16} />
          {t("settings.appointments.form.cards.serviceSelector.time", time)}
        </div>
      )}
      {option.durationType === "fixed" && option.price && (
        <div className="inline-flex gap-2 items-center text-xs italic">
          <DollarSign size={16} /> {currencyFormat(option.price)}
        </div>
      )}
      {option.durationType === "flexible" && option.pricePerHour && (
        <div className="inline-flex gap-2 items-center text-xs italic">
          <DollarSign size={16} />{" "}
          {t("common.pricePerHour", {
            price: currencyFormat(option.pricePerHour),
          })}
        </div>
      )}
    </span>
  );
};

const ServiceLoader: React.FC = () => {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="w-full h-5" />
      <Skeleton className="w-full h-4" />
      <Skeleton className="w-full h-4" />
    </div>
  );
};

export type ServiceSelectorProps = {
  id?: string;
  value?: string;
  disabled?: boolean;
  excludeIds?: string[];
  className?: string;
  placeholder?: string;
  onItemSelect?: (value: string | undefined) => void;
  /** Receives the full service when using the fetched catalog. */
  onValueChange?: (value: AppointmentOption | undefined) => void;
  allowClear?: boolean;
  /** Restrict choices to a caller-provided set, without fetching the service catalog. */
  options?: { value: string; label: string }[];
};

export const ServiceSelector = React.forwardRef<
  HTMLButtonElement,
  ServiceSelectorProps
>(
  (
    {
      disabled,
      className,
      excludeIds,
      value,
      onItemSelect,
      onValueChange,
      allowClear,
      placeholder,
      options,
      ...rest
    },
    ref,
  ) => {
    const t = useI18n("ui");
    const [itemsCache, setItemsCache] = React.useState<
      Record<string, AppointmentOption>
    >({});

    const getServices = React.useCallback(
      async (page: number, search?: string) => {
        const limit = 10;
        if (options) {
          const query = search?.trim().toLocaleLowerCase() ?? "";
          const filtered = options.filter(
            (option) =>
              !excludeIds?.includes(option.value) &&
              option.label.toLocaleLowerCase().includes(query),
          );

          return {
            items: filtered.slice((page - 1) * limit, page * limit),
            hasMore: page * limit < filtered.length,
          };
        }

        const result = await servicesApi.getServices({
          page,
          limit,
          search,
          priorityId: value ? [value] : undefined,
        });

        setItemsCache((prev) => ({
          ...prev,
          ...result.items.reduce(
            (map, cur) => ({
              ...map,
              [cur._id]: cur,
            }),
            {} as typeof itemsCache,
          ),
        }));

        return {
          items: result.items
            .filter((option) => !excludeIds?.find((id) => id === option._id))
            .map((option) => ({
              label: <ServiceLabel option={option} />,
              shortLabel: (
                <span className="block min-w-0 truncate">{option.name}</span>
              ),
              value: option._id,
            })) satisfies IComboboxItem[],
          hasMore: page * limit < result.total,
        };
      },
      [value, setItemsCache, t, excludeIds, options],
    );

    const onValueChangeRef = React.useRef(onValueChange);
    onValueChangeRef.current = onValueChange;

    React.useEffect(() => {
      if (options) return;

      onValueChangeRef.current?.(value ? itemsCache[value] : undefined);
    }, [value, itemsCache, options]);

    return (
      <ComboboxAsync
        {...rest}
        ref={ref}
        // @ts-ignore Allow clear passthrough
        onChange={onItemSelect}
        disabled={disabled}
        className={cn("flex font-normal text-base max-w-full", className)}
        placeholder={placeholder ?? t("serviceSelector.placeholder")}
        value={value}
        selectedItem={options?.find((option) => option.value === value)}
        allowClear={allowClear}
        fetchItems={getServices}
        loader={<ServiceLoader />}
      />
    );
  },
);

ServiceSelector.displayName = "ServiceSelector";
