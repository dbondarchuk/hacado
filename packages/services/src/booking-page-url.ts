type BookingPage = { slug?: string; content?: unknown; publishDate?: Date };

function containsBookingBlock(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some(containsBookingBlock);

  const record = value as Record<string, unknown>;
  return (
    record.type === "BookingModern" ||
    record.type === "BookingSimple" ||
    Object.values(record).some(containsBookingBlock)
  );
}

export function findBookingPageUrl(
  websiteUrl: string,
  pages: BookingPage[],
): string | undefined {
  const candidates = pages.filter(
    (page) =>
      typeof page.slug === "string" &&
      !page.slug.includes("[") &&
      (!page.publishDate || +new Date(page.publishDate) <= Date.now()) &&
      containsBookingBlock(page.content),
  );

  const page =
    candidates.find((item) => item.slug === "book") ??
    candidates.sort((a, b) => a.slug!.localeCompare(b.slug!))[0];

  if (!page) return undefined;

  const slug = page.slug!.replace(/^\/+|\/+$/g, "");
  return `${websiteUrl.replace(/\/+$/, "")}${slug ? `/${slug}` : "/"}`;
}
