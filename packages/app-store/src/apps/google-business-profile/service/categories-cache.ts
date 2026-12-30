import type { GbpCategory } from "../models";

export function gbpCategoriesCacheKey(
  regionCode: string,
  languageCode: string,
): string {
  return `google-business-profile:categories:${regionCode.toUpperCase()}:${languageCode.toLowerCase()}`;
}

export function parseGbpCategoriesCache(
  raw: string | null,
): GbpCategory[] | undefined {
  if (!raw) return undefined;

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return undefined;

    const categories: GbpCategory[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object" || !("name" in item)) continue;

      const name = (item as { name?: unknown }).name;
      if (typeof name !== "string" || !name) continue;

      const displayName = (item as { displayName?: unknown }).displayName;
      categories.push({
        name,
        displayName: typeof displayName === "string" ? displayName : undefined,
      });
    }

    return categories.length > 0 ? categories : undefined;
  } catch {
    return undefined;
  }
}

export function mergeGbpCategories(
  ...lists: Array<GbpCategory | GbpCategory[] | undefined>
): GbpCategory[] {
  const byName = new Map<string, GbpCategory>();
  for (const list of lists) {
    const items = !list ? [] : Array.isArray(list) ? list : [list];
    for (const category of items) {
      if (!category?.name || byName.has(category.name)) continue;

      byName.set(category.name, category);
    }
  }

  return [...byName.values()];
}
