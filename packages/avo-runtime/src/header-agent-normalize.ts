import { colors, themeColorPresets } from "@hacado/types/configuration/styling";
import {
  pageHeaderLogoNameFontSize,
  pageHeaderLogoNameFontWeight,
  pageHeaderLogoSize,
  pageHeaderSchema,
  zPageHeaderBackgroundColor,
} from "@hacado/types/pages";

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function themeColorPresetFor(
  name: (typeof colors)[number],
): (typeof themeColorPresets)[number] {
  return `var(--value-${name}-color)`;
}

function normalizeHeaderColor(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value !== "string") return undefined;

  const trimmed = value.trim();
  if (!trimmed) return undefined;

  const direct = zPageHeaderBackgroundColor.safeParse(trimmed);
  if (direct.success) return direct.data;

  if ((colors as readonly string[]).includes(trimmed)) {
    return themeColorPresetFor(trimmed as (typeof colors)[number]);
  }

  // Hex / named CSS colors are not valid in pageHeaderSchema — drop them.
  return undefined;
}

function normalizeHeaderMenuItem(
  item: unknown,
): Record<string, unknown> | null {
  if (!item || typeof item !== "object" || Array.isArray(item)) return null;

  const raw = item as Record<string, unknown>;
  const typeRaw = asString(raw.type).toLowerCase();
  const type =
    typeRaw === "button" || typeRaw === "cta" || typeRaw === "primary"
      ? "button"
      : typeRaw === "spacer"
        ? "spacer"
        : typeRaw === "submenu"
          ? "submenu"
          : typeRaw === "icon"
            ? "icon"
            : "link";

  if (type === "spacer") {
    return { type: "spacer" };
  }

  const label =
    typeof raw.label === "string" || Array.isArray(raw.label)
      ? raw.label
      : asString(raw.text) || asString(raw.title) || "Link";

  if (type === "submenu") {
    const childrenSource = Array.isArray(raw.children) ? raw.children : [];
    const children = childrenSource
      .map(normalizeHeaderMenuItem)
      .filter((item): item is Record<string, unknown> => Boolean(item))
      .map((item) =>
        item.type === "spacer" || item.type === "submenu"
          ? { type: "link", url: "/", label: "Link" }
          : { ...item, type: item.type === "button" ? "link" : item.type },
      );

    if (!children.length) {
      return {
        type: "link",
        url: asString(raw.url) || asString(raw.href) || "/",
        label,
      };
    }

    const next: Record<string, unknown> = {
      type: "submenu",
      label,
      children,
    };

    if (typeof raw.twoColumns === "boolean") next.twoColumns = raw.twoColumns;
    if (typeof raw.hideChevron === "boolean") {
      next.hideChevron = raw.hideChevron;
    }

    if (raw.scrolled && typeof raw.scrolled === "object") {
      next.scrolled = raw.scrolled;
    }

    if (raw.mobile && typeof raw.mobile === "object") {
      next.mobile = raw.mobile;
    }

    return next;
  }

  const safeType = type === "button" ? "button" : "link";
  const url =
    asString(raw.url) || asString(raw.href) || asString(raw.to) || "/";

  const next: Record<string, unknown> = { type: safeType, url, label };

  if (safeType === "button") {
    const variant = asString(raw.variant);
    next.variant =
      variant &&
      [
        "default",
        "primary",
        "secondary",
        "destructive",
        "outline",
        "ghost",
        "link",
        "link-underline",
        "link-dashed",
      ].includes(variant)
        ? variant
        : "primary";
  }

  if (safeType === "link") {
    const variant = asString(raw.variant);
    if (
      variant &&
      ["none", "default", "underline", "standalone", "dashed"].includes(variant)
    ) {
      next.variant = variant;
    }
  }

  if (typeof raw.showOnMobileHeader === "boolean") {
    next.showOnMobileHeader = raw.showOnMobileHeader;
  }

  if (raw.scrolled && typeof raw.scrolled === "object") {
    next.scrolled = raw.scrolled;
  }

  if (raw.mobile && typeof raw.mobile === "object") {
    next.mobile = raw.mobile;
  }

  return next;
}

export function normalizeHeaderPayload(
  value: unknown,
): Record<string, unknown> {
  const root =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};

  const menuSource = Array.isArray(root.menu) ? root.menu : [];
  const parsedMenu = pageHeaderSchema.shape.menu.safeParse(menuSource);
  const menu = parsedMenu.success
    ? parsedMenu.data
    : menuSource
        .map(normalizeHeaderMenuItem)
        .filter((item): item is Record<string, unknown> => Boolean(item));

  const positionRaw = asString(root.position).toLowerCase();
  const position = ["static", "sticky", "fixed"].includes(positionRaw)
    ? positionRaw
    : root.sticky === true
      ? "sticky"
      : "static";

  const logoSizeRaw = asString(root.logoSize).toLowerCase();
  const logoSize = (pageHeaderLogoSize as readonly string[]).includes(
    logoSizeRaw,
  )
    ? logoSizeRaw
    : undefined;

  const logoNameFontSizeRaw = asString(root.logoNameFontSize).toLowerCase();
  const logoNameFontSize = (
    pageHeaderLogoNameFontSize as readonly string[]
  ).includes(logoNameFontSizeRaw)
    ? logoNameFontSizeRaw
    : undefined;

  const normalized: Record<string, unknown> = {
    name: asString(root.name) || "Main header",
    menu:
      menu.length > 0 || Array.isArray(root.menu)
        ? menu
        : [
            { type: "link", url: "/", label: "Home" },
            { type: "link", url: "/services", label: "Services" },
            {
              type: "button",
              url: "/book",
              label: "Book Now",
              variant: "primary",
            },
          ],
    position,
    sticky: position === "sticky",
  };

  const backgroundColor = normalizeHeaderColor(root.backgroundColor);
  if (backgroundColor !== undefined) {
    normalized.backgroundColor = backgroundColor;
  }

  const textColor = normalizeHeaderColor(root.textColor);
  if (textColor !== undefined) normalized.textColor = textColor;

  if (typeof root.hideName === "boolean") normalized.hideName = root.hideName;
  if (typeof root.showLogo === "boolean") normalized.showLogo = root.showLogo;
  if (typeof root.backdropBlur === "boolean") {
    normalized.backdropBlur = root.backdropBlur;
  }

  if (typeof root.shadow === "boolean" || root.shadow === null) {
    normalized.shadow = root.shadow;
  }

  if (typeof root.fullWidthContent === "boolean") {
    normalized.fullWidthContent = root.fullWidthContent;
  }

  if (typeof root.borderRadius === "string") {
    normalized.borderRadius = root.borderRadius;
  }

  if (typeof root.collapsedMenuBehavior === "string") {
    normalized.collapsedMenuBehavior = root.collapsedMenuBehavior;
  }

  if (typeof root.useCustomMenuButton === "boolean") {
    normalized.useCustomMenuButton = root.useCustomMenuButton;
  }

  if (typeof root.collapseMenuOnOverflow === "boolean") {
    normalized.collapseMenuOnOverflow = root.collapseMenuOnOverflow;
  }

  if (typeof root.allowContentAbove === "boolean") {
    normalized.allowContentAbove = root.allowContentAbove;
  }

  if (typeof root.useCustomWidth === "boolean") {
    normalized.useCustomWidth = root.useCustomWidth;
  }

  for (const key of ["width", "scrolled", "mobile", "menuButton"] as const) {
    if (
      root[key] &&
      typeof root[key] === "object" &&
      !Array.isArray(root[key])
    ) {
      normalized[key] = root[key];
    }
  }

  if (typeof root.topOffset === "number") normalized.topOffset = root.topOffset;

  if (logoSize) normalized.logoSize = logoSize;
  if (logoNameFontSize) normalized.logoNameFontSize = logoNameFontSize;
  if (
    typeof root.logoNameFontWeight === "string" &&
    (pageHeaderLogoNameFontWeight as readonly string[]).includes(
      root.logoNameFontWeight,
    )
  ) {
    normalized.logoNameFontWeight = root.logoNameFontWeight;
  }

  if (
    typeof root.customLogoText === "string" ||
    Array.isArray(root.customLogoText)
  ) {
    normalized.customLogoText = root.customLogoText;
  }

  const logo = pageHeaderSchema.shape.logo.safeParse(root.logo);
  if (logo.success && logo.data !== undefined) normalized.logo = logo.data;

  return normalized;
}
