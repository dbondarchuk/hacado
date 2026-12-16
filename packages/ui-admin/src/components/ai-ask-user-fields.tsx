"use client";

import { useI18n } from "@hacado/i18n/client";
import type { AskUserInput } from "@hacado/types/ai";
import type { AskUserInputChange } from "@hacado/ui-admin-kit/ai";
import { Button } from "@hacado/ui/button";
import { useCurrencyFormat, useTimeZone } from "@hacado/ui/context";
import { use12HourFormat } from "@hacado/ui/hooks";
import { DateTimeInput } from "@hacado/ui/time-picker";
import { DateTime } from "luxon";
import { AddonSelector } from "./addon-selector";
import { AssetSelectorInput } from "./asset-selector-input";
import { CustomerSelector } from "./customer-selector";
import { MemberSelector } from "./member-selector";
import { PageSelectorInput } from "./page-selector-input";
import { PromoCodeSelector } from "./promo-code-selector";
import { ServiceSelector } from "./service-selector";
import { SyncedPaymentSelector } from "./synced-payment-selector";
import { TemplateSelector } from "./template-selector";

function AskUserDateTimeField(props: {
  kind: "date" | "datetime";
  value: string;
  onChange: AskUserInputChange;
  disabled?: boolean;
}) {
  const timeZone = useTimeZone();
  const uses12HourFormat = use12HourFormat();
  const parsed = props.value
    ? DateTime.fromISO(props.value, { setZone: true, zone: timeZone })
    : null;

  const dateValue = parsed?.isValid
    ? parsed.toJSDate()
    : props.value
      ? new Date(props.value)
      : undefined;

  const validDate =
    dateValue && !Number.isNaN(dateValue.getTime()) ? dateValue : undefined;

  return (
    <DateTimeInput
      value={validDate}
      disabled={props.disabled}
      timeZone={timeZone}
      hideTime={props.kind === "date"}
      use12HourFormat={uses12HourFormat}
      clearable
      className="h-8 min-w-0 w-full text-[11px]"
      onChange={(next) => {
        if (!next) {
          props.onChange("");
          return;
        }

        const zoned = DateTime.fromJSDate(next).setZone(timeZone);

        props.onChange(
          props.kind === "date"
            ? zoned.toISODate() || ""
            : zoned.toISO({ suppressMilliseconds: true }) || "",
        );
      }}
    />
  );
}

function AskUserPromoCodeField(props: {
  value: string;
  onChange: AskUserInputChange;
  disabled?: boolean;
}) {
  const t = useI18n("ui");
  const currencyFormat = useCurrencyFormat();

  return (
    <PromoCodeSelector
      value={props.value || undefined}
      disabled={props.disabled}
      onItemSelect={(next) => props.onChange(next)}
      onValueChange={(promoCode) => {
        if (!promoCode) return;

        const amount =
          promoCode.type === "percentage"
            ? `${promoCode.value}%`
            : currencyFormat(promoCode.value);

        props.onChange(
          promoCode.code,
          `${promoCode.name} (${t("promoCodeSelector.amountOff", { amount })})`,
        );
      }}
    />
  );
}

const ENTITY_PLACEHOLDER = "ID or search…";

function freeTextPlaceholder(placeholder?: string) {
  const value = placeholder?.trim();
  if (!value || /^id or search\b/i.test(value)) return undefined;

  return value;
}

function AskUserTextInput(props: {
  value: string;
  onChange: AskUserInputChange;
  disabled?: boolean;
  placeholder?: string;
  multiline?: boolean;
}) {
  const placeholder = freeTextPlaceholder(props.placeholder);
  const className =
    "border-input bg-background min-w-0 w-full rounded-md border px-2 text-[11px]";

  if (props.multiline) {
    return (
      <textarea
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        placeholder={placeholder}
        disabled={props.disabled}
        rows={4}
        className={`${className} py-1.5`}
      />
    );
  }

  return (
    <input
      type="text"
      value={props.value}
      onChange={(event) => props.onChange(event.target.value)}
      placeholder={placeholder}
      disabled={props.disabled}
      className={`${className} h-7`}
    />
  );
}

export function renderAdminAskUserInput(
  input: AskUserInput,
  value: string,
  onChange: AskUserInputChange,
  disabled?: boolean,
) {
  switch (input.kind) {
    case "customer":
      return (
        <CustomerSelector
          value={value || undefined}
          disabled={disabled}
          onItemSelect={(next) => onChange(next ?? "")}
          onValueChange={(customer) => {
            if (!customer) return;

            onChange(customer._id, customer.name);
          }}
        />
      );
    case "member":
      return (
        <MemberSelector
          value={value || undefined}
          disabled={disabled}
          onItemSelect={(next) => onChange(next)}
          onValueChange={(member) => {
            if (!member) return;

            onChange(member._id, member.name);
          }}
        />
      );
    case "page":
      return (
        <PageSelectorInput
          value={value || null}
          disabled={disabled}
          placeholder={input.placeholder ?? ENTITY_PLACEHOLDER}
          onChange={(next, label) => onChange(next, label)}
        />
      );
    case "asset":
      return (
        <AssetSelectorInput
          value={value || null}
          disabled={disabled}
          placeholder={input.placeholder ?? ENTITY_PLACEHOLDER}
          onChange={(next, label) => onChange(next, label)}
        />
      );
    case "service":
      return (
        <ServiceSelector
          value={value || undefined}
          disabled={disabled}
          onItemSelect={(next) => onChange(next ?? "")}
          onValueChange={(service) => {
            if (!service) return;

            onChange(service._id, service.name);
          }}
        />
      );
    case "addon":
      return (
        <AddonSelector
          value={value || undefined}
          disabled={disabled}
          onItemSelect={(next) => onChange(next ?? "")}
          onValueChange={(addon) => {
            if (!addon) return;

            onChange(addon._id, addon.name);
          }}
        />
      );
    case "emailTemplate":
      return (
        <TemplateSelector
          type="email"
          value={value || undefined}
          disabled={disabled}
          onItemSelect={(next) => onChange(next)}
          onValueChange={(template) => {
            if (!template) return;

            onChange(template._id, template.name);
          }}
        />
      );
    case "promoCode":
      return (
        <AskUserPromoCodeField
          value={value}
          onChange={onChange}
          disabled={disabled}
        />
      );
    case "syncedPayment":
      return (
        <SyncedPaymentSelector
          value={value || undefined}
          disabled={disabled}
          onItemSelect={(next) => onChange(next)}
          onValueChange={(payment) => {
            if (!payment) return;

            const label = [
              payment.customer?.name || payment.appointment?.customer?.name,
              payment.externalId,
            ]
              .filter(Boolean)
              .join(" · ");

            onChange(payment._id, label || payment.externalId);
          }}
        />
      );
    case "options":
      return input.options?.length ? (
        <div className="flex flex-wrap gap-1.5">
          {input.options.map((option) => (
            <Button
              key={option.value}
              type="button"
              size="sm"
              variant={value === option.value ? "default" : "outline"}
              className="h-7 text-[11px]"
              disabled={disabled}
              onClick={() => onChange(option.value, option.label)}
            >
              {option.label}
            </Button>
          ))}
        </div>
      ) : null;
    case "date":
    case "datetime":
      return (
        <AskUserDateTimeField
          kind={input.kind}
          value={value}
          onChange={onChange}
          disabled={disabled}
        />
      );
    case "text":
    case "textarea":
      return (
        <AskUserTextInput
          value={value}
          onChange={onChange}
          disabled={disabled}
          placeholder={input.placeholder}
          multiline={input.kind === "textarea"}
        />
      );
    default:
      return (
        <AskUserTextInput
          value={value}
          onChange={onChange}
          disabled={disabled}
          placeholder={input.placeholder}
        />
      );
  }
}
