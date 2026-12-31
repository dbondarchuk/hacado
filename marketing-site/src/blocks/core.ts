/** Shared constants, ids, and style helpers for block factories. */

export const SIGNUP_URL = "https://app.hacado.com/auth/signup";
export const SIGNIN_URL = "https://app.hacado.com/auth/signin";
export const DOCS_URL = "https://docs.hacado.com";
/** Public gallery of full-site template demos (admin app). */
export const TEMPLATE_PREVIEWS_URL = "https://app.hacado.com/template-previews";
export const SUPPORT_EMAIL = "support@hacado.com";
export const GITHUB_ISSUES_URL =
  "https://github.com/dbondarchuk/hacado/issues/new";

/**
 * Keep content paths as relative `/assets/...` (matches `public/assets` in the
 * Vite prototype). Seed uploads those files as org assets and rewrites to
 * `/assets/public/marketing/...` (or `/assets/public/svg/...`) before Mongo upsert.
 */
export function assetUrl(src: string) {
  if (!src || /^https?:\/\//i.test(src) || src.startsWith("data:")) {
    return src;
  }
  return src.startsWith("/") ? src : `/${src}`;
}

export const C = {
  primary: "var(--value-primary-color)",
  primaryFg: "var(--value-primary-foreground-color)",
  background: "var(--value-background-color)",
  muted: "var(--value-muted-color)",
  mutedFg: "var(--value-muted-foreground-color)",
  accent: "var(--value-accent-color)",
  accentFg: "var(--value-accent-foreground-color)",
  card: "var(--value-card-color)",
  foreground: "var(--value-foreground-color)",
  border: "var(--value-border-color)",
  secondary: "var(--value-secondary-color)",
  brand: "var(--value-accent-foreground-color)",
  brandFg: "var(--value-muted-color)",
  body: "var(--value-foreground-color)",
  white: "0 0% 100%",
};

let seq = 0;

export function resetIds() {
  seq = 0;
}

export function bid() {
  seq += 1;
  return `block-${String(seq).padStart(5, "0")}`;
}

export function block(
  type: string,
  data: Record<string, unknown>,
  metadata?: Record<string, unknown>,
  id?: string,
) {
  return metadata
    ? { type, id: id ?? bid(), data, metadata }
    : { type, id: id ?? bid(), data };
}

export function sv(value: unknown, extra: Record<string, unknown> = {}) {
  return [{ value, ...extra }];
}

export function pad(
  top: number,
  right: number,
  bottom: number,
  left: number,
  unit: "rem" | "px" | "vw" = "rem",
) {
  return sv({
    top: { value: top, unit },
    right: { value: right, unit },
    bottom: { value: bottom, unit },
    left: { value: left, unit },
  });
}

export function gap(n: number, unit: "rem" | "px" = "rem") {
  return sv({ value: n, unit });
}

export function size(n: number, unit: "rem" | "px" | "%" | "vw" = "rem") {
  return sv({ value: n, unit });
}

/** PageHero h1: 2.25rem, 3.75rem from md up. */
export const heroHeadingFontSize = [
  { value: { value: 2.25, unit: "rem" } },
  { value: { value: 3.75, unit: "rem" }, breakpoint: ["md"] },
];

export function radius(px = 16) {
  return sv({ value: px, unit: "px" });
}

export const emptyPad = pad(0, 0, 0, 0);

/** Attach an HTML class to a block. Readers merge `base.className`. */
export function withClass<T>(node: T, className?: string) {
  if (!className) return node;
  const target = node as T & { base?: { id?: string; className?: string } };
  const prev = target.base?.className;
  target.base = {
    ...target.base,
    className: prev ? `${prev} ${className}` : className,
  };
  return target;
}

type EntranceBlock = {
  data?: { style?: Record<string, unknown> };
};

/** Copied from page-builder `entranceAnimation`. Reveal once, on first view. */
export function entranceAnimation(
  delay = 0,
  duration = 0.7,
): Record<string, unknown> {
  return {
    transition: [
      {
        value: {
          properties: ["opacity", "transform"],
          timingFunction: "ease-in-out",
          duration,
        },
      },
    ],
    opacity: [
      { value: 0 },
      {
        value: 100,
        state: [{ state: "firstTimeInView", target: { type: "self" } }],
      },
    ],
    transform: [
      {
        value: {
          functions: [
            { function: "translateY", values: [{ value: 10, unit: "px" }] },
          ],
        },
      },
      {
        value: {
          functions: [
            { function: "translateY", values: [{ value: 0, unit: "px" }] },
          ],
        },
        state: [{ state: "firstTimeInView", target: { type: "self" } }],
      },
    ],
  };
}

/** Copied from page-builder `withEntrance`. */
export function withEntrance<T extends EntranceBlock>(block: T, delay = 0): T {
  if (!block.data) return block;

  block.data = {
    ...block.data,
    style: {
      ...block.data.style,
      ...entranceAnimation(delay),
    },
  };
  return block;
}
