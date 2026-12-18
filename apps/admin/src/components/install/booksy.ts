import type { Schedule } from "@hacado/types/configuration/schedule";
import type { BusinessIndustry, PostalAddress } from "@hacado/types/utils";

export type BooksyImport = {
  name: string;
  about: string;
  logo?: string;
  images: string[];
  imagesTruncated: boolean;
  address: PostalAddress;
  country?: string;
  currency?: string;
  industry?: BusinessIndustry;
  schedule?: Schedule;
  services: {
    name: string;
    description: string;
    group: string;
    duration: number;
    price?: number;
  }[];
};

// Nuxt serializes its state as an array of references. Only decode the public
// business record, never execute scripts from the page.
function decodeNuxt(
  values: unknown[],
  index: number,
  cache = new Map<number, unknown>(),
): unknown {
  if (!Number.isInteger(index) || index < 0 || index >= values.length) {
    return null;
  }

  if (cache.has(index)) return cache.get(index);

  const value = values[index];
  if (Array.isArray(value)) {
    if (value[0] === "Reactive" || value[0] === "ShallowReactive") {
      return decodeNuxt(values, value[1] as number, cache);
    }

    const result: unknown[] = [];
    cache.set(index, result);
    for (const item of value) {
      result.push(
        typeof item === "number" ? decodeNuxt(values, item, cache) : null,
      );
    }

    return result;
  }

  if (value && typeof value === "object") {
    const result: Record<string, unknown> = Object.create(null);
    cache.set(index, result);
    for (const [key, item] of Object.entries(value)) {
      if (typeof item === "number") {
        result[key] = decodeNuxt(values, item, cache);
      }
    }

    return result;
  }

  return value;
}

const obj = (value: unknown): Record<string, any> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, any>)
    : {};

const str = (value: unknown, max = 256): string =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

const arr = (value: unknown): any[] => (Array.isArray(value) ? value : []);

/** Booksy sometimes puts the complete address in schema.org streetAddress. */
function streetAddressFromBooksy(address: Record<string, any>): string {
  const street = str(address.streetAddress);
  const components = street.split(",").map((part) => part.trim());
  const locality = str(address.addressLocality).toLocaleLowerCase();
  const region = str(address.addressRegion).toLocaleLowerCase();
  const postal = str(address.postalCode).toLocaleLowerCase();
  const country = str(address.addressCountry).toLocaleLowerCase();
  const normalized = (value: string) =>
    value.toLocaleLowerCase().replace(/\s+/g, " ").trim();

  const knownSuffixes = new Set(
    [
      locality,
      region,
      postal,
      country,
      [locality, region].filter(Boolean).join(" "),
      [region, postal].filter(Boolean).join(" "),
      [locality, postal].filter(Boolean).join(" "),
      [locality, region, postal].filter(Boolean).join(" "),
    ]
      .filter(Boolean)
      .map(normalized),
  );

  while (
    components.length > 1 &&
    knownSuffixes.has(normalized(components.at(-1)!))
  ) {
    components.pop();
  }

  return components.join(", ");
}

export function parseBooksyPage(
  html: string,
  businessId: string,
): BooksyImport | null {
  const jsonScripts = [
    ...html.matchAll(
      /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi,
    ),
  ];

  let metadata: Record<string, any> = {};
  for (const script of jsonScripts) {
    try {
      const candidate = obj(JSON.parse(script[1]!));
      if (
        typeof candidate.name === "string" &&
        typeof candidate.url === "string" &&
        new URL(candidate.url).pathname
          .split("/")
          .pop()
          ?.startsWith(`${businessId}_`)
      ) {
        metadata = candidate;
        break;
      }
    } catch {
      /* Ignore invalid structured data. */
    }
  }

  if (!metadata.name) return null;

  let business: Record<string, any> = {};
  const nuxt = html.match(
    /<script\b(?=[^>]*\bid=["']__NUXT_DATA__["'])[^>]*>([\s\S]*?)<\/script\s*>/i,
  );

  if (nuxt) {
    try {
      const values: unknown = JSON.parse(nuxt[1]!);
      if (Array.isArray(values) && values.length <= 100000) {
        const root = obj(decodeNuxt(values, 0));
        business = obj(obj(root.data)[`business:${businessId}`]);
      }
    } catch {
      /* Structured data can still provide business details. */
    }
  }

  const address = obj(metadata.address);
  const category = str(arr(business.businessCategories)[0]?.slug).toLowerCase();
  const industries: Record<string, BusinessIndustry> = {
    "barber-shop": "hair-salon",
    "hair-salon": "hair-salon",
    "nail-salon": "nail-salon",
    "beauty-salon": "beauty-salon",
    "tattoo-shop": "tattoo-parlor",
    "day-spa": "day-spa",
  };

  const schedule: Schedule = Array.from({ length: 7 }, (_, i) => ({
    weekDay: i + 1,
    shifts: [],
  }));

  let hasHours = false;
  for (const hours of arr(metadata.openingHoursSpecification)) {
    const h = obj(hours);
    const start = str(h.opens),
      end = str(h.closes);

    if (
      !/^\d{2}:\d{2}$/.test(start) ||
      !/^\d{2}:\d{2}$/.test(end) ||
      start >= end
    ) {
      continue;
    }

    for (const day of arr(h.dayOfWeek)) {
      const index = [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ].indexOf(String(day).split("/").pop()!);

      if (index >= 0) {
        schedule[index]!.shifts.push({ start, end });
        hasHours = true;
      }
    }
  }

  const services: BooksyImport["services"] = [];
  const names = new Set<string>();
  for (const category of arr(business.serviceCategories)) {
    for (const service of arr(category?.services)) {
      if (service?.isAvailableForCustomerBooking === false) continue;

      for (const variant of arr(service?.variants)) {
        const base = str(service?.name);
        const label = str(variant?.label);
        const name = str(label ? `${base} - ${label}` : base);
        const duration = Number(variant?.duration);
        if (
          name.length < 2 ||
          !Number.isFinite(duration) ||
          duration < 1 ||
          duration > 1440 ||
          names.has(name.toLowerCase())
        ) {
          continue;
        }

        names.add(name.toLowerCase());
        const price =
          typeof variant.price === "number" &&
          variant.type === "X" &&
          variant.price >= 1
            ? variant.price
            : undefined;

        services.push({
          name,
          description: str(service.description, 1024),
          group: str(category?.name),
          duration: Math.floor(duration),
          price,
        });

        if (services.length >= 300) break;
      }

      if (services.length >= 300) break;
    }

    if (services.length >= 300) break;
  }

  const logo = str(metadata.logo, 2048);
  const images = obj(business.images);
  const imageUrls = [
    ...arr(images.bizPhoto),
    ...arr(images.inspiration),
    ...arr(images.cover),
  ]
    .map((image) => str(image?.image, 2048))
    .filter((url) => /^https:\/\/d2zdpiztbgorvt\.cloudfront\.net\//i.test(url));

  return {
    name: str(metadata.name, 128),
    about: str(business.description, 1024),
    logo: /^https:\/\/d2zdpiztbgorvt\.cloudfront\.net\//i.test(logo)
      ? logo
      : undefined,
    images: [...new Set(imageUrls)].slice(0, 10),
    imagesTruncated: new Set(imageUrls).size > 10,
    address: {
      streetAddress: streetAddressFromBooksy(address),
      addressLocality: str(address.addressLocality, 128),
      addressRegion: str(address.addressRegion, 128),
      postalCode: str(address.postalCode, 32),
    },
    country: str(address.addressCountry, 2).toUpperCase(),
    currency: str(metadata.currenciesAccepted, 3).toUpperCase(),
    industry: industries[category],
    schedule: hasHours ? schedule : undefined,
    services,
  };
}
