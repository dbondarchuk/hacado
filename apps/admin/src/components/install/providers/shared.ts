import type { Schedule } from "@hacado/types/configuration/schedule";
import type { BusinessImport } from "../import-types";

export const record = (v: unknown): Record<string, any> =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, any>)
    : {};

export const array = (v: unknown): any[] => (Array.isArray(v) ? v : []);
export const text = (v: unknown, limit = 256) =>
  typeof v === "string"
    ? v
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .trim()
        .slice(0, limit)
    : "";

export const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export function scriptJson(html: string, id: string): any {
  const match = html.match(
    new RegExp(
      `<script\\b(?=[^>]*\\bid=["']${id}["'])[^>]*>([\\s\\S]*?)<\\/script\\s*>`,
      "i",
    ),
  );

  try {
    return match ? JSON.parse(match[1]!) : {};
  } catch {
    return {};
  }
}

export function metadata(html: string): Record<string, any> {
  for (const match of html.matchAll(
    /<script\b(?=[^>]*type=["']application\/ld\+json["'])[^>]*>([\s\S]*?)<\/script\s*>/gi,
  )) {
    try {
      const json = record(JSON.parse(match[1]!));
      const candidates = json["@graph"] ? array(json["@graph"]) : [json];
      const business = candidates.find(
        (v) => v?.name && (v?.address || v?.openingHoursSpecification),
      );

      if (business) return business;
    } catch {
      /* Ignore invalid JSON-LD. */
    }
  }

  return {};
}

export function hoursFromMetadata(value: unknown): Schedule | undefined {
  const schedule: Schedule = days.map((_, i) => ({
    weekDay: i + 1,
    shifts: [],
  }));

  let found = false;
  for (const h of array(value)) {
    const start = text(h.opens),
      end = text(h.closes);

    if (
      !/^\d\d:\d\d$/.test(start) ||
      !/^\d\d:\d\d$/.test(end) ||
      start >= end
    ) {
      continue;
    }

    for (const d of Array.isArray(h.dayOfWeek) ? h.dayOfWeek : [h.dayOfWeek]) {
      const i = days.indexOf(String(d).split("/").pop()!);
      if (i >= 0) {
        schedule[i]!.shifts.push({ start, end });
        found = true;
      }
    }
  }

  return found ? schedule : undefined;
}

export type BusinessImportData = {
  meta: Record<string, any>;
  next: any;
  name: string;
  about: string;
  logo: string;
  currency: string;
  country: string;
  schedule: Schedule | undefined;
  industry: BusinessImport["industry"];
  images: string[];
  rows: any[];
  address: Record<string, any>;
};

export function baseData(html: string): BusinessImportData {
  const meta = metadata(html),
    address = record(meta.address),
    next = scriptJson(html, "__NEXT_DATA__");

  return {
    meta,
    next,
    name: text(meta.name, 128),
    about: text(meta.description, 1024),
    logo: text(record(meta.logo).url || meta.logo, 2048),
    currency: text(meta.currenciesAccepted, 3),
    country: text(address.addressCountry, 2),
    schedule: hoursFromMetadata(meta.openingHoursSpecification),
    industry: undefined as BusinessImport["industry"],
    images: [] as string[],
    rows: [] as any[],
    address,
  };
}

export function finishData(data: BusinessImportData): BusinessImport | null {
  const {
    name,
    about,
    logo,
    currency,
    country,
    schedule,
    industry,
    rows,
    address,
  } = data;

  let { images } = data;
  if (!name) return null;

  const seen = new Set<string>();
  const services: BusinessImport["services"] = [];
  for (const row of rows) {
    const n = text(row.name),
      duration = Number(row.duration),
      price = Number(row.price);

    if (
      n.length < 2 ||
      seen.has(n.toLowerCase()) ||
      !Number.isFinite(duration) ||
      duration < 1 ||
      duration > 1440
    ) {
      continue;
    }

    seen.add(n.toLowerCase());
    services.push({
      name: n,
      description: text(row.description, 1024),
      group: text(row.group),
      duration: Math.floor(duration),
      price:
        row.price != null && Number.isFinite(price) && price >= 1
          ? price
          : undefined,
    });

    if (services.length >= 300) break;
  }

  images = [...new Set(images.filter(Boolean))];
  return {
    name,
    about,
    logo: logo || undefined,
    images: images.slice(0, 10),
    imagesTruncated: images.length > 10,
    address: {
      streetAddress: text(address.streetAddress),
      addressLocality: text(address.addressLocality, 128),
      addressRegion: text(address.addressRegion, 128),
      postalCode: text(address.postalCode, 32),
    },
    country: country.toUpperCase(),
    currency: currency.toUpperCase(),
    schedule,
    industry,
    services,
  };
}
