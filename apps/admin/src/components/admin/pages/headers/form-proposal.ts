import {
  isPageHeaderResetField,
  mergePageHeaderPatch,
} from "@hacado/ai-avo/page-header-change";

const PAGE_HEADER_SCALAR_KEYS = [
  "name",
  "position",
  "backgroundColor",
  "textColor",
  "hideName",
  "showLogo",
  "logo",
  "logoSize",
  "logoNameFontSize",
  "logoNameFontWeight",
  "sticky",
  "backdropBlur",
  "shadow",
  "fullWidthContent",
  "collapseMenuOnOverflow",
  "collapsedMenuBehavior",
  "useCustomMenuButton",
  "useCustomWidth",
  "borderRadius",
  "topOffset",
  "allowContentAbove",
] as const;

const PAGE_HEADER_OBJECT_KEYS = [
  "menu",
  "width",
  "customLogoText",
  "scrolled",
  "mobile",
  "menuButton",
] as const;

const NULLABLE_SCALAR_KEYS = new Set<string>([
  "backgroundColor",
  "textColor",
  "logo",
  "shadow",
]);

type HeaderFormAccess = {
  getValue: (name: string) => unknown;
  setValue: (name: string, value: unknown) => void;
};

export function applyPageHeaderFormProposal(
  form: HeaderFormAccess,
  data: Record<string, unknown>,
  resetFields?: unknown,
) {
  if (
    resetFields !== undefined &&
    (!Array.isArray(resetFields) || !resetFields.every(isPageHeaderResetField))
  ) {
    throw new Error("Invalid header override fields");
  }

  for (const key of PAGE_HEADER_SCALAR_KEYS) {
    const value = data[key];
    if (value === undefined) continue;

    if (value === null) {
      if (NULLABLE_SCALAR_KEYS.has(key)) form.setValue(key, null);
      continue;
    }

    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {
      form.setValue(key, value);
    }
  }

  for (const key of PAGE_HEADER_OBJECT_KEYS) {
    const value = data[key];
    if (value === undefined) continue;

    const current = form.getValue(key);
    const next =
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      current &&
      typeof current === "object" &&
      !Array.isArray(current)
        ? mergePageHeaderPatch(
            current as Record<string, unknown>,
            value as Record<string, unknown>,
          )
        : value;

    form.setValue(key, next);
  }

  if (resetFields !== undefined) {
    for (const path of resetFields) form.setValue(path, undefined);
  }

  if (typeof data.position === "string" && data.sticky === undefined) {
    form.setValue("sticky", data.position === "sticky");
  }
}
