import type { LayoutTemplateService } from "@hacado/builder/types";
import { flattenCatalogServiceIds } from "@hacado/types/configuration/booking";
import type { IServicesContainer } from "@hacado/types/services";

function plainText(value: unknown): string {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return "";

  const parts: string[] = [];
  const walk = (nodes: unknown[]) => {
    for (const node of nodes) {
      if (!node || typeof node !== "object") continue;

      const record = node as Record<string, unknown>;
      if (typeof record.text === "string") parts.push(record.text);
      if (Array.isArray(record.children)) walk(record.children);
    }
  };

  walk(value);
  return parts.join("").trim();
}

function serviceSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Read only booking-catalog services, using the tenant's server container. */
export async function loadLayoutTemplateServicesCore(
  services: IServicesContainer,
  deserializeMarkdown: (markdown: string) => unknown,
): Promise<LayoutTemplateService[]> {
  const booking =
    await services.configurationService.getConfiguration("booking");

  const ids = [...new Set(flattenCatalogServiceIds(booking?.catalog))];
  const options = await Promise.all(
    ids.map((id) => services.catalogService.getService(id)),
  );

  const entries = options.flatMap((option, index) => {
    if (!option) return [];

    const name = String(option.name ?? "").trim();
    if (!name) return [];

    return [
      {
        id: ids[index],
        name,
        slug: serviceSlug(name),
        description: plainText(deserializeMarkdown(option.description || "")),
        pageSlug: "",
      },
    ];
  });

  const slugCounts = new Map<string, number>();
  for (const item of entries) {
    slugCounts.set(item.slug, (slugCounts.get(item.slug) ?? 0) + 1);
  }

  await Promise.all(
    entries.map(async (item) => {
      if (!item.slug || slugCounts.get(item.slug) !== 1) return;

      const slug = `service/${item.slug}`;
      const page = await services.pagesService.getPageBySlug(slug);
      if (
        page?.published &&
        page.title.trim() === item.name &&
        (!page.publishDate ||
          new Date(page.publishDate).getTime() <= Date.now())
      ) {
        item.pageSlug = slug;
      }
    }),
  );

  return entries;
}
