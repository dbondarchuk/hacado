import { isCatalogFontFamily } from "../style-inputs/helpers/font-family";

/**
 * Walk a page/footer document (and nested RTE marks) and return catalog font
 * family names used as custom fontFamily values.
 */
export function collectUsedCatalogFonts(document: unknown): string[] {
  const found = new Set<string>();

  const visit = (node: unknown) => {
    if (node == null || typeof node !== "object") return;

    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }

    const record = node as Record<string, unknown>;

    // RTE marks / loose props: fontFamily is a CSS string.
    collectFromFontFamilyField(record.fontFamily, found);

    const style = record.style;
    if (style && typeof style === "object" && !Array.isArray(style)) {
      // Block styles: usually StyleVariantValue[], but AI/legacy may use a bare string.
      collectFromFontFamilyField(
        (style as Record<string, unknown>).fontFamily,
        found,
      );
    }

    for (const value of Object.values(record)) {
      if (value && typeof value === "object") visit(value);
    }
  };

  visit(document);
  return [...found];
}

function collectFromFontFamilyField(fontFamily: unknown, found: Set<string>) {
  if (typeof fontFamily === "string") {
    maybeAdd(fontFamily, found);
    return;
  }

  if (!Array.isArray(fontFamily)) return;

  for (const variant of fontFamily) {
    if (
      variant &&
      typeof variant === "object" &&
      typeof (variant as { value?: unknown }).value === "string"
    ) {
      maybeAdd((variant as { value: string }).value, found);
    }
  }
}

function maybeAdd(value: string, found: Set<string>) {
  const candidate = extractCatalogFamily(value);
  if (candidate) found.add(candidate);
}

/** Accepts a token, raw family name, or CSS stack; returns catalog name if any. */
export function extractCatalogFamily(value: string): string | null {
  if (!value || value === "inherit") return null;

  if (isCatalogFontFamily(value)) return value;

  const first = value
    .split(",")[0]
    ?.replace(/^["']|["']$/g, "")
    .trim();

  if (first && isCatalogFontFamily(first)) return first;

  return null;
}
