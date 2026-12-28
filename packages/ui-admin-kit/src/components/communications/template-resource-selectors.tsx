"use client";

import {
  communicationsApi,
  type CommunicationResourceTarget,
} from "@hacado/api-sdk/admin/communications";
import { discountsApi } from "@hacado/api-sdk/admin/discounts";
import { useI18n, useLocale } from "@hacado/i18n/client";
import type {
  TemplateResourceDefinition,
  TemplateResourceReference,
} from "@hacado/types/communication";
import { ComboboxAsync } from "@hacado/ui/combobox-async";
import { useCurrency, useTimeZone } from "@hacado/ui/context";
import { toast } from "@hacado/ui/sonner";
import {
  discountTemplateArguments,
  discountVersion,
  isDiscountActive,
} from "@hacado/utils/discount-template";
import React from "react";

type SelectorProps = {
  definition: TemplateResourceDefinition;
  value?: TemplateResourceReference;
  disabled?: boolean;
  target: CommunicationResourceTarget;
  onChange: (
    binding: TemplateResourceReference | undefined,
    args: Record<string, unknown>,
  ) => void;
};

async function fetchDiscounts(page: number, search?: string) {
  const limit = 25;
  const result = await discountsApi.getDiscounts({
    page,
    limit,
    search,
    enabled: [true],
  });

  return {
    items: result.items.map((item) => ({ value: item._id, label: item.name })),
    hasMore: page * limit < result.total,
  };
}

function DiscountResourceSelector({
  definition,
  value,
  disabled,
  onChange,
}: SelectorProps) {
  const t = useI18n("admin");
  const locale = useLocale();
  const currency = useCurrency();
  const timeZone = useTimeZone();
  const currentRequest = React.useRef(0);
  React.useEffect(
    () => () => {
      currentRequest.current++;
    },
    [],
  );

  return (
    <ComboboxAsync
      fetchItems={fetchDiscounts}
      value={value?.resourceId}
      allowClear
      placeholder={t("avoInsights.selectDiscount")}
      disabled={disabled}
      onChange={(id) => {
        const request = ++currentRequest.current;
        onChange(undefined, {});
        if (!id) return;

        void discountsApi
          .getDiscounts({ priorityId: [id], limit: 25 })
          .then((result) => {
            if (request !== currentRequest.current) return;

            const discount = result.items.find((item) => item._id === id);
            if (!discount || !isDiscountActive(discount)) {
              throw new Error("Resource unavailable");
            }

            onChange(
              {
                provider: definition.provider,
                asset: definition.asset,
                resourceId: id,
                revision: discountVersion(discount),
              },
              {
                [definition.roots[0]!]: discountTemplateArguments(
                  discount,
                  locale,
                  currency,
                  timeZone,
                ),
              },
            );
          })
          .catch(() => {
            if (request === currentRequest.current) {
              toast.error(t("avoInsights.discountUnavailable"));
            }
          });
      }}
    />
  );
}

/** Add selector components here; the dialog itself stays provider-agnostic. */
const selectors: Record<string, React.ComponentType<SelectorProps>> = {
  "core:discount": DiscountResourceSelector,
};

function AppResourceSelector({
  definition,
  target,
  value,
  disabled,
  onChange,
}: SelectorProps) {
  const t = useI18n("admin");
  const options = React.useRef(
    new Map<
      string,
      { binding: TemplateResourceReference; arguments: Record<string, unknown> }
    >(),
  );

  const fetchItems = React.useCallback(
    async (page: number, search?: string) => {
      const result = await communicationsApi.listCommunicationResourceOptions(
        target,
        definition.provider,
        definition.asset,
        page,
        search,
      );

      for (const item of result.items) options.current.set(item.value, item);
      return {
        items: result.items.map(({ value, label }) => ({ value, label })),
        hasMore: result.hasMore,
      };
    },
    [target, definition.provider, definition.asset],
  );

  return (
    <ComboboxAsync
      value={value?.resourceId}
      allowClear
      disabled={disabled}
      placeholder={t("communications.select")}
      fetchItems={fetchItems}
      onChange={(id) => {
        if (!id) return onChange(undefined, {});

        const selected = options.current.get(id);
        if (!selected) {
          onChange(undefined, {});
          toast.error(t("communications.requestError"));
          return;
        }

        onChange(selected.binding, selected.arguments);
      }}
    />
  );
}

export function TemplateResourceSelector(props: SelectorProps) {
  const t = useI18n("admin");
  const Selector =
    selectors[props.definition.provider] ??
    (props.definition.provider.startsWith("app:")
      ? AppResourceSelector
      : undefined);

  return Selector ? (
    <Selector {...props} />
  ) : (
    <p className="text-sm text-destructive">
      {t("communications.requestError")}
    </p>
  );
}
