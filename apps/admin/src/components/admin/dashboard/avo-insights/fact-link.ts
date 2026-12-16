import type { AvoInsight } from "@hacado/types/avo-insights";

export function insightFactHref(insight: AvoInsight, key: string) {
  const ref = (type: string) =>
    insight.entityRefs.find((item) => item.type === type)?.id;

  const appointmentId =
    ref("appointment") ??
    (insight.target?.type === "appointment"
      ? insight.target.appointmentId
      : undefined);

  if (key === "customer") {
    const id =
      ref("customer") ??
      (insight.target?.type === "customer" ||
      insight.target?.type === "appointment"
        ? insight.target.customerId
        : undefined);

    return id
      ? `/dashboard/customers/${encodeURIComponent(id)}/details`
      : undefined;
  }

  if (key === "member") {
    const id =
      ref("member") ??
      (insight.target?.type === "member"
        ? insight.target.memberId
        : undefined) ??
      (insight.memberIds.length === 1 ? insight.memberIds[0] : undefined);

    return id
      ? `/dashboard/settings/team/${encodeURIComponent(id)}/profile`
      : undefined;
  }

  if ((key === "service" || key === "date") && appointmentId) {
    return `/dashboard/appointments/${encodeURIComponent(appointmentId)}`;
  }

  if (key === "service") {
    const id = ref("service");
    return id
      ? `/dashboard/catalog/services/${encodeURIComponent(id)}`
      : undefined;
  }

  if (
    (key === "name" && ref("customer-package")) ||
    (key === "code" && ref("gift-card"))
  ) {
    return insight.actions.find(
      (action) => action.kind === "link" && action.href,
    )?.href;
  }
}
