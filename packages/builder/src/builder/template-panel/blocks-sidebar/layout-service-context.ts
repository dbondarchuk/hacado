import type { LayoutTemplateContext } from "../../../documents/types";

/** A service layout must never silently use the first of several services. */
export function contextForLayout(
  context: LayoutTemplateContext,
  layoutKind: string,
  pageSlug: unknown,
): LayoutTemplateContext {
  if (layoutKind !== "service") return context;

  const services = context.services ?? [];
  const slug =
    typeof pageSlug === "string" ? pageSlug.replace(/^\/+|\/+$/g, "") : "";

  const matches = slug
    ? services.filter((service) =>
        [service.pageSlug, service.slug && `service/${service.slug}`].some(
          (candidate) =>
            candidate && candidate.replace(/^\/+|\/+$/g, "") === slug,
        ),
      )
    : [];

  const selected =
    matches.length === 1
      ? matches
      : matches.length === 0 && services.length === 1
        ? services
        : [];

  return { ...context, services: selected };
}
