import type { Discount } from "@hacado/types/booking";

export function discountTemplateArguments(
  discount: Discount,
  locale: string,
  currency: string,
  timeZone: string,
) {
  const code = discount.codes?.[0];
  if (!code) throw new Error("The discount has no code");

  const value =
    discount.type === "percentage"
      ? `${discount.value}%`
      : new Intl.NumberFormat(locale, { style: "currency", currency }).format(
          discount.value,
        );

  return {
    name: discount.name,
    code,
    valueFormatted: value,
    expiresAtFormatted: discount.endDate
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeZone,
        }).format(new Date(discount.endDate))
      : "",
  };
}

export function discountVersion(discount: Discount) {
  return new Date(discount.updatedAt).toISOString();
}

export function isDiscountActive(discount: Discount, now = Date.now()) {
  return (
    discount.enabled &&
    !!discount.codes?.[0] &&
    (!discount.startDate || +new Date(discount.startDate) <= now) &&
    (!discount.endDate || +new Date(discount.endDate) > now) &&
    (!discount.appointmentEndDate ||
      +new Date(discount.appointmentEndDate) > now)
  );
}
