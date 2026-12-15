import { z } from "zod";

const strings = z.array(z.string().max(100)).max(12).default([]);

export const lookBriefSchema = z.object({
  mood: z.string().max(300).default(""),
  palette: z
    .object({
      primary: strings,
      background: strings,
      text: strings,
      accent: strings,
    })
    .default({ primary: [], background: [], text: [], accent: [] }),
  typography: z
    .object({
      heading: strings,
      body: strings,
      scale: z.string().max(100).optional(),
      weight: z.string().max(100).optional(),
    })
    .default({ heading: [], body: [] }),
  geometry: z
    .object({
      borderRadius: z.string().max(100).optional(),
      shadows: strings,
      spacing: z.string().max(100).optional(),
      contentWidth: z.string().max(100).optional(),
    })
    .default({ shadows: [] }),
  composition: z
    .object({
      header: z.string().max(300).optional(),
      hero: z.string().max(300).optional(),
      sections: z
        .array(
          z.object({
            type: z.string().max(100),
            layout: z.string().max(200),
            density: z.string().max(100).optional(),
            columns: z.number().int().min(1).max(12).optional(),
          }),
        )
        .max(30)
        .default([]),
      footer: z.string().max(300).optional(),
    })
    .default({ sections: [] }),
  imagery: z
    .object({ style: z.string().max(300).optional(), searchQueries: strings })
    .default({ searchQueries: [] }),
  notes: z.array(z.string().max(400)).max(20).default([]),
});

export type LookBrief = z.infer<typeof lookBriefSchema>;

function objectValue(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function listValue(value: unknown, limit = 100, maxItems = 12): string[] {
  const values = Array.isArray(value) ? value : [value];
  return values
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim().slice(0, limit))
    .filter(Boolean)
    .slice(0, maxItems);
}

function textValue(value: unknown, limit: number): string | undefined {
  return typeof value === "string" ? value.trim().slice(0, limit) : undefined;
}

function sectionsValue(value: unknown) {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => {
      const section = objectValue(item);
      const type = textValue(section.type, 100);
      const layout = textValue(section.layout, 200);
      if (!type || !layout) return null;

      const columns =
        typeof section.columns === "number" &&
        Number.isInteger(section.columns) &&
        section.columns >= 1 &&
        section.columns <= 12
          ? section.columns
          : undefined;

      return {
        type,
        layout,
        density: textValue(section.density, 100),
        columns,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .slice(0, 30);
}

export function parseLookBrief(value: unknown): LookBrief {
  const raw = objectValue(value);
  const palette = objectValue(raw.palette);
  const typography = objectValue(raw.typography);
  const geometry = objectValue(raw.geometry);
  const composition = objectValue(raw.composition);
  const imagery = objectValue(raw.imagery);

  return lookBriefSchema.parse({
    mood: textValue(raw.mood, 300) ?? "",
    palette: {
      primary: listValue(palette.primary),
      background: listValue(palette.background),
      text: listValue(palette.text),
      accent: listValue(palette.accent),
    },
    typography: {
      heading: listValue(
        typography.heading ??
          (typeof raw.typography === "string" ? raw.typography : undefined),
      ),
      body: listValue(typography.body),
      scale: textValue(typography.scale, 100),
      weight: textValue(typography.weight, 100),
    },
    geometry: {
      borderRadius: textValue(geometry.borderRadius, 100),
      shadows: listValue(geometry.shadows),
      spacing: textValue(geometry.spacing ?? raw.geometry, 100),
      contentWidth: textValue(geometry.contentWidth, 100),
    },
    composition: {
      header: textValue(composition.header ?? raw.composition, 300),
      hero: textValue(composition.hero, 300),
      sections: sectionsValue(composition.sections),
      footer: textValue(composition.footer, 300),
    },
    imagery: {
      style: textValue(imagery.style ?? raw.imagery, 300),
      searchQueries: listValue(imagery.searchQueries),
    },
    notes: listValue(raw.notes, 400, 20),
  });
}
